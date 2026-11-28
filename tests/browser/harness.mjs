import {chromium} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
import {createSiteModel,siteAPI} from './interaction-site.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
export async function fixture(testInfo,{extension=true,profile=null,site='basic',contract={},startPath='/'}={}){
 const caseId=testInfo.title.split(' ')[0];if(process.env.SV_QA_MEMORY_MARKER)fs.writeFileSync(process.env.SV_QA_MEMORY_MARKER,JSON.stringify({stage:'browser',testId:caseId,phase:'start'}));
 const profileRoot=process.env.SV_QA_PROFILE_ROOT||path.join(root,'artifacts','browsers');fs.mkdirSync(profileRoot,{recursive:true});
 const output=fs.mkdtempSync(path.join(profileRoot,'t-'));
 const html=fs.readFileSync(path.join(root,'tests/browser',site==='interactions'?'interaction-fixture.html':'chatgpt-fixture.html'));
 const model=createSiteModel(contract);
 const server=http.createServer(async(req,res)=>{if(await siteAPI(req,res,model))return;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 const ext=path.join(output,'extension');fs.mkdirSync(ext,{recursive:true});const provenance=[];
 for(const name of fs.readdirSync(path.join(root,'extension'))){const src=path.join(root,'extension',name);if(!fs.statSync(src).isFile())continue;const bytes=fs.readFileSync(src);let text=bytes.toString('utf8');if(/\.js$/.test(name))text=text.replaceAll('https://chatgpt.com',origin);if(name==='manifest.json')text=text.replaceAll('https://chatgpt.com/*','http://127.0.0.1/*');fs.writeFileSync(path.join(ext,name),text);provenance.push({name,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),localSha256:crypto.createHash('sha256').update(text).digest('hex')});}
 fs.writeFileSync(path.join(output,'fixture-provenance.json'),JSON.stringify({adaptation:'Exact origin replacement in JS; manifest match uses loopback host (Chrome match patterns do not include ports). Real MV3 worker/storage/scripts/CSS; no product hooks or mocked chrome APIs.',origin,files:provenance},null,2));
 const userData=profile||path.join(output,'profile');let context;
 const executablePath=process.env.SV_QA_CHROMIUM;
 async function memory(page,phase){if(!process.env.SV_QA_JS_MEMORY)return;let cdp;try{cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');const metrics=await cdp.send('Performance.getMetrics');const dom=await cdp.send('Memory.getDOMCounters');const values=Object.fromEntries(metrics.metrics.filter(m=>['JSHeapUsedSize','JSHeapTotalSize','Documents','Nodes','JSEventListeners'].includes(m.name)).map(m=>[m.name,m.value]));fs.appendFileSync(process.env.SV_QA_JS_MEMORY,JSON.stringify({at:new Date().toISOString(),testId:caseId,phase,scope:'CDP target metrics; not total RAM; no forced GC; diagnostic instrumentation enabled',...values,dom})+'\n');}catch(e){fs.appendFileSync(process.env.SV_QA_JS_MEMORY,JSON.stringify({testId:caseId,phase,error:e.message})+'\n');}finally{await cdp?.detach().catch(()=>{});}}
 async function launch(){console.log('fixture launching',testInfo.title.split(' ')[0]);context=await chromium.launchPersistentContext(userData,{channel:'chromium',...(executablePath?{executablePath}:{}),timeout:20000,headless:true,chromiumSandbox:true,ignoreDefaultArgs:extension?['--disable-extensions']:[],viewport:{width:1440,height:1000},args:extension?[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]:[]});
  console.log('fixture browser connected');
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')||route.request().url().startsWith('chrome-extension://')?route.continue():route.abort());console.log('fixture routing ready');
  const page=context.pages()[0]||await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>console.log('fixture page error:',e.message));console.log('fixture navigating');await page.goto(origin+startPath,{timeout:15000,waitUntil:'domcontentloaded'});console.log('fixture document loaded');
  if(site==='interactions')await page.locator('#site-main[data-ready="true"]').waitFor();
  if(extension)await page.locator('#cgww-host').waitFor({state:'attached',timeout:10000});console.log('fixture ready');
  await memory(page,'ready');return page;
 }
 try{const page=await launch();return {page,origin,siteState:()=>structuredClone(model),get context(){return context;},async worker(){return context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');},async restart(){await memory(context.pages()[0],'before-restart');await context.close();return launch();},async close(){if(context?.pages()[0])await memory(context.pages()[0],'end');await context?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}};}catch(e){await context?.close();server.closeAllConnections();server.close();throw e;}
}
export async function split(page){await page.getByRole('button',{name:'メインチャット表示中。分割表示を開始',exact:true}).click();const frame=page.frameLocator('#cgww-host iframe').first();await frame.locator('#prompt-textarea').waitFor();return frame;}
export async function saved(page){await page.getByRole('button',{name:/未保存・再試行|保存中/}).waitFor({state:'hidden'});}
