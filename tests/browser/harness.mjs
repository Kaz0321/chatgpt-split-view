import {chromium,test as base} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
import {createSiteModel,siteAPI} from './interaction-site.mjs';
import {recordContext} from './evidence.mjs';
import {acquireLock,sha256} from '../../scripts/qa/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const recordings=new WeakMap();
const resources=new WeakMap();
export async function bounded(promise,label='browser operation',ms=10000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('HARNESS_TIMEOUT: '+label)),ms);})]);}finally{clearTimeout(timer);}}
export const test=base.extend({_qaCleanup:[async({},use,info)=>{try{await use();}finally{for(const close of resources.get(info)||[])await bounded(close(),'test teardown',20000);resources.delete(info);}},{auto:true,timeout:25000}]});
export async function fixture(testInfo,{extension=true,profile=null,site='basic',contract={},startPath='/'}={}){
 const caseId=testInfo.title.split(' ')[0];if(process.env.SV_QA_MEMORY_MARKER)fs.writeFileSync(process.env.SV_QA_MEMORY_MARKER,JSON.stringify({stage:'browser',testId:caseId,phase:'start'}));
 const allowedRoot=fs.realpathSync(root);
 const profileRoot=process.env.SV_QA_PROFILE_ROOT||path.join(root,'artifacts','browsers');
 if(!path.resolve(profileRoot).startsWith(path.join(allowedRoot,'artifacts')+path.sep))throw Error('PROFILE_SCOPE: profile root must be under project artifacts');
 fs.mkdirSync(profileRoot,{recursive:true});if(!fs.realpathSync(profileRoot).startsWith(path.join(allowedRoot,'artifacts')+path.sep))throw Error('PROFILE_SCOPE: linked profile root rejected');
 const output=fs.mkdtempSync(path.join(profileRoot,'t-'));
 const html=fs.readFileSync(path.join(root,'tests/browser',site==='interactions'?'interaction-fixture.html':'chatgpt-fixture.html'));
 const model=createSiteModel(contract);
 const server=http.createServer(async(req,res)=>{if(await siteAPI(req,res,model))return;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 const userData=profile||path.join(output,'profile');
 if(!path.resolve(userData).startsWith(fs.realpathSync(profileRoot)+path.sep)||(fs.existsSync(userData)&&!fs.realpathSync(userData).startsWith(fs.realpathSync(profileRoot)+path.sep)))throw Error('PROFILE_SCOPE: only disposable project QA profiles are accepted');
 const unlock=acquireLock(userData+'.qa-lock',{caseId});
 let context,recorder,epoch=0,closed=false;
 try {
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin=`http://127.0.0.1:${server.address().port}`;
 const ext=path.join(output,'extension');fs.mkdirSync(ext,{recursive:true});const provenance=[];
 const candidate=process.env.SV_QA_EXTENSION_DIR||path.join(root,'extension');
 for(const name of fs.readdirSync(candidate)){const src=path.join(candidate,name);if(!fs.statSync(src).isFile())continue;const bytes=fs.readFileSync(src);let text=bytes.toString('utf8');if(/\.js$/.test(name))text=text.replaceAll('https://chatgpt.com',origin);if(name==='manifest.json')text=text.replaceAll('https://chatgpt.com/*','http://127.0.0.1/*');fs.writeFileSync(path.join(ext,name),text);provenance.push({name,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),localSha256:crypto.createHash('sha256').update(text).digest('hex')});}
 fs.writeFileSync(path.join(output,'fixture-provenance.json'),JSON.stringify({adaptation:'Exact origin replacement in JS; manifest match uses loopback host (Chrome match patterns do not include ports). Real MV3 worker/storage/scripts/CSS; no product hooks or mocked chrome APIs.',origin,files:provenance},null,2));
 const executablePath=process.env.SV_QA_CHROMIUM;
 async function memory(page,phase){if(!process.env.SV_QA_JS_MEMORY)return;let cdp;try{cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');const metrics=await cdp.send('Performance.getMetrics');const dom=await cdp.send('Memory.getDOMCounters');const values=Object.fromEntries(metrics.metrics.filter(m=>['JSHeapUsedSize','JSHeapTotalSize','Documents','Nodes','JSEventListeners'].includes(m.name)).map(m=>[m.name,m.value]));fs.appendFileSync(process.env.SV_QA_JS_MEMORY,JSON.stringify({at:new Date().toISOString(),testId:caseId,phase,scope:'CDP target metrics; not total RAM; no forced GC; diagnostic instrumentation enabled',...values,dom})+'\n');}catch(e){fs.appendFileSync(process.env.SV_QA_JS_MEMORY,JSON.stringify({testId:caseId,phase,error:e.message})+'\n');}finally{await cdp?.detach().catch(()=>{});}}
 async function launch(){console.log('fixture launching',testInfo.title.split(' ')[0]);context=await chromium.launchPersistentContext(userData,{channel:'chromium',...(executablePath?{executablePath}:{}),timeout:20000,headless:true,chromiumSandbox:true,ignoreDefaultArgs:extension?['--disable-extensions']:[],viewport:{width:1440,height:1000},args:extension?[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]:[]});
  recorder=await recordContext(context,testInfo,++epoch,{profileId:sha256(userData),mode:extension?'OFF':'BASE',windowMode:'normal',browserVersion:context.browser()?.version(),extensionFiles:provenance});recordings.set(context,recorder);
  if(extension){
   const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});
   const actual=await bounded(worker.evaluate(async names=>{
    const files=[];
    for(const name of names){const response=await fetch(chrome.runtime.getURL(name));files.push({name,bytes:Array.from(new Uint8Array(await response.arrayBuffer()))});}
    return {extensionId:chrome.runtime.id,files};
   },provenance.map(p=>p.name)),'runtime identity');
   for(const file of actual.files)if(sha256(Buffer.from(file.bytes))!==provenance.find(p=>p.name===file.name).localSha256)throw Error('EXTENSION_MISMATCH: '+file.name);
   fs.writeFileSync(path.join(recorder.directory,'extension-runtime.json'),JSON.stringify({extensionId:actual.extensionId,files:provenance},null,2));
  }
  console.log('fixture browser connected');
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')||route.request().url().startsWith('chrome-extension://')?route.continue():route.abort());console.log('fixture routing ready');
  const page=context.pages()[0]||await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>console.log('fixture page error:',e.message));console.log('fixture navigating');await page.goto(origin+startPath,{timeout:15000,waitUntil:'domcontentloaded'});console.log('fixture document loaded');
  if(site==='interactions')await page.locator('#site-main[data-ready="true"]').waitFor();
  if(extension)await page.locator('#cgww-host').waitFor({state:'attached',timeout:10000});console.log('fixture ready');
  await memory(page,'ready');return page;
 }
 async function stop(reason){let failure;try{if(recorder)await bounded(recorder.finish(reason),'evidence finalization',10000);}catch(e){failure=e;}finally{recorder=null;if(context)await bounded(context.close(),'owned context close',10000);}if(failure)throw failure;}
 async function close(){if(closed)return;closed=true;try{if(context?.pages()[0])await memory(context.pages()[0],'end');await stop('close');}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}}
 const cleanup=async()=>{try{await close();}finally{unlock();resources.get(testInfo)?.delete(cleanup);}};if(!resources.has(testInfo))resources.set(testInfo,new Set());resources.get(testInfo).add(cleanup);
 const page=await launch();return {page,origin,output,siteState:()=>structuredClone(model),get context(){return context;},async worker(){return context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});},async restart(){await memory(context.pages()[0],'before-restart');await stop('restart');return launch();},close:cleanup};
 }catch(e){try{await recorder?.finish('setup-error');}catch(cleanup){e.cause=cleanup;}finally{await context?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));unlock();}throw e;}
}
export async function split(page){await page.getByRole('button',{name:'メインチャット表示中。分割表示を開始',exact:true}).click();const frame=page.frameLocator('#cgww-host iframe').first();await frame.locator('#prompt-textarea').waitFor();recordings.get(page.context())?.annotate({mode:'ON'});return frame;}
export async function saved(page){await page.getByRole('button',{name:/未保存・再試行|保存中/}).waitFor({state:'hidden'});}
