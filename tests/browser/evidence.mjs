import {randomUUID} from 'node:crypto';
import {exportLiveTrace} from './live-trace.mjs';
import fs from 'node:fs';import path from 'node:path';
import {sha256} from '../../scripts/qa/contracts.mjs';
export async function recordContext(context,info,epoch,metadata={},{liveTarget=null,liveURL=null}={}){
 const directory=info.outputPath(`attempt-${info.retry||0}`,`context-${epoch}`);fs.mkdirSync(directory,{recursive:true,mode:liveTarget?0o700:0o777});
 const events=[],pages=new Map(),artifacts=[];const startedAt=new Date().toISOString();
 const record=(type,data)=>events.push({at:new Date().toISOString(),type,...data});
 function observe(page){if(pages.has(page))return;const id=pages.size;pages.set(page,id);record('page',{page:id});
  if(liveTarget){page.on('close',()=>record('page-close',{page:id}));return;}
  page.on('console',m=>record('console',{page:id,level:m.type(),text:m.text()}));
  page.on('pageerror',e=>record('pageerror',{page:id,message:e.message}));
  page.on('requestfailed',r=>record('requestfailed',{page:id,url:r.url(),method:r.method(),failure:r.failure()}));
  page.on('response',r=>{if(r.status()>=400)record('http-error',{page:id,url:r.url(),status:r.status()});});
  page.on('close',()=>record('page-close',{page:id}));
 }
 if(liveTarget)observe(liveTarget);else{context.on('page',observe);for(const p of context.pages())observe(p);}
 await context.tracing.start({screenshots:!liveTarget,snapshots:true,sources:!liveTarget});
 let finished=false;
 return {directory,annotate(values){Object.assign(metadata,values);},async finish(reason){
  if(finished)return;finished=true;const errors=[],marker=liveTarget?randomUUID():null;
  for(const [page,id] of pages){if(page.isClosed())continue;const file=path.join(directory,`page-${id}.png`);try{if(liveTarget){
     if(new URL(page.url()).origin!==metadata.origin||(liveURL&&page.url()!==liveURL))throw Error('LIVE screenshot target lost its authorized origin');
     await page.evaluate(value=>console.info(value),marker);
     await page.locator('main').filter({visible:true}).screenshot({path:file,timeout:5000});
    }else await page.screenshot({path:file,timeout:5000});artifacts.push(file);}catch(e){errors.push({page:id,error:e.message});}}
  const trace=path.join(directory,'trace.zip'),raw=liveTarget?path.join(directory,'raw-trace.private.zip'):trace;
  try{
   await context.tracing.stop({path:raw});
   if(liveTarget)exportLiveTrace(raw,trace,marker,liveURL);
   artifacts.push(trace);
  }catch(e){errors.push({trace:e.message});}
  finally{if(liveTarget)fs.rmSync(raw,{force:true});}
  const log=path.join(directory,'events.json');fs.writeFileSync(log,JSON.stringify(events,null,2));artifacts.push(log);
  const runtime=path.join(directory,'extension-runtime.json');if(fs.existsSync(runtime))artifacts.push(runtime);
  const receipt={caseId:info.title.split(' ')[0],attempt:info.retry||0,epoch,artifactDirectory:directory,startedAt,endedAt:new Date().toISOString(),reason,expected:info.title,observed:{pages:pages.size,events:events.length},...metadata,errors,artifacts:artifacts.map(file=>({file:path.basename(file),sha256:sha256(fs.readFileSync(file))}))};
  fs.writeFileSync(path.join(directory,'receipt.json'),JSON.stringify(receipt,null,2));
  if(info.attach)await info.attach(`context-${epoch}-receipt`,{path:path.join(directory,'receipt.json'),contentType:'application/json'});
  if(errors.length)throw Error('EVIDENCE_CAPTURE_FAILED: '+JSON.stringify(errors));
 }};
}
