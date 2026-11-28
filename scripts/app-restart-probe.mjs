// Opt-in local component-extension probe; never attaches to an existing browser.
// Usage: node scripts/app-restart-probe.mjs <Chrome-for-Testing executable>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url)),exe=process.argv[2];
const standard=process.argv.includes('--standard-ui');
assert(exe&&fs.existsSync(exe),'Provide an installed Chrome for Testing executable');
const output=fs.mkdtempSync(path.join(os.tmpdir(),'cgww-app-restart-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const html='<!doctype html><title>Synthetic restart probe</title><h1>Synthetic restart probe</h1><div id="prompt-textarea" contenteditable="true" role="textbox"></div><button id="clear">Simulate host clear</button><pre id="result"></pre>';
const requests=[];
const server=http.createServer((req,res)=>{requests.push(req.url);res.setHeader('Content-Type','text/html');res.end(html);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`;
const rows=[];
function write(dir,name,text){fs.writeFileSync(path.join(dir,name),text);}
function prepare(kind){
 const dir=path.join(output,kind+'-extension');fs.mkdirSync(dir);
 let drafts=fs.readFileSync(path.join(root,'extension/drafts.js'),'utf8');
 if(kind==='baseline'){
  const r=spawnSync('git',['show','75e1a50c442d21d292dc46501f8ad2b3148ddef7:extension/drafts.js'],{cwd:root,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);drafts=r.stdout;
 }
 write(dir,'drafts.js',drafts);
 write(dir,'core.js',fs.readFileSync(path.join(root,'extension/core.js'),'utf8').replace("const ORIGIN = 'https://chatgpt.com'",`const ORIGIN = '${origin}'`));
 fs.copyFileSync(path.join(root,'extension/persistence.js'),path.join(dir,'persistence.js'));
 write(dir,'manifest.json',JSON.stringify({manifest_version:3,name:'Synthetic restart component probe '+kind,version:'1.0.0',permissions:['storage'],background:{service_worker:'worker.js'},content_scripts:[{matches:[origin+'/*'],js:['drafts.js','probe.js'],run_at:'document_idle'}]}));
 write(dir,'worker.js',`importScripts('core.js','persistence.js');const store=CGWWPersistence.create(chrome.storage);chrome.runtime.onMessage.addListener((m,s,reply)=>{(async()=>{if(m.probe==='window'){const w=await chrome.windows.get(s.tab.windowId);return {type:w.type,id:w.id,extension:chrome.runtime.id};}return store.handle(m,s.tab.id,'${origin}/c/synthetic001');})().then(reply,e=>reply({error:e.message}));return true;});`);
 write(dir,'probe.js',`(async()=>{
 const request=m=>chrome.runtime.sendMessage(m).then(r=>{if(r?.error)throw Error(r.error);return r;});
 const win=await request({probe:'window'}),claim=await request({action:'load'});
 const pane=claim.snapshot?.panes[0]||{id:'synthetic',url:'${origin}/c/synthetic001',title:'Synthetic',visible:true};
 let sequence=0,pending=Promise.resolve(),writes=0;
 const save=()=>{const snapshot={enabled:true,panes:[structuredClone(pane)]};const n=++sequence;pending=pending.then(()=>request({action:'save',id:claim.id,token:claim.token,sequence:n,snapshot})).then(()=>{writes++;});};
 const editor=document.getElementById('prompt-textarea'),out=document.getElementById('result');
 const recovery=CGWWDrafts.connect(document,pane,save);
 new MutationObserver(()=>recovery.attempt()).observe(editor,{childList:true,subtree:true,characterData:true});
 const show=()=>{out.textContent=JSON.stringify({window:win,text:CGWWDrafts.text(editor),draft:pane.draft,backups:pane.draftBackups||[],writes,loaded:!!claim.snapshot});};
 editor.addEventListener('input',()=>pending.then(show));
 document.getElementById('clear').addEventListener('click',()=>{editor.textContent='';setTimeout(async()=>{await pending;const group=await request({action:'saveGroup',id:claim.id,token:claim.token,name:'Synthetic after clear',snapshot:{enabled:true,panes:[structuredClone(pane)]}});await chrome.storage.local.set({probeGroup:group.id});show();out.dataset.cleared='true';},50);});
 if(claim.snapshot){const {probeGroup}=await chrome.storage.local.get('probeGroup');const group=probeGroup?await request({action:'readGroup',id:probeGroup}):null;show();out.dataset.group=JSON.stringify(group?.snapshot?.panes[0]||null);}else show();
 out.dataset.ready='true';
})().catch(e=>{document.getElementById('result').textContent=JSON.stringify({error:e.message});});`);
 return dir;
}
async function connection(url){
 const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 let serial=0;const waiters=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=waiters.get(m.id);waiters.delete(m.id);m.error?p?.reject(Error(JSON.stringify(m.error))):p?.resolve(m.result);}};
 return {close:()=>ws.close(),call(method,params={}){return new Promise((resolve,reject)=>{const id=++serial;waiters.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}};
}
async function launch(kind,phase,extension){
 const profile=path.join(output,kind+'-profile');fs.mkdirSync(profile,{recursive:true});
 const portFile=path.join(profile,'DevToolsActivePort');if(fs.existsSync(portFile))fs.unlinkSync(portFile);
 const setup=standard&&phase==='write';
 const args=[`--user-data-dir=${profile}`,...(standard?[]:[`--load-extension=${extension}`]),'--remote-debugging-port=0','--no-first-run','--no-default-browser-check',setup?'chrome://extensions':`--app=${origin}/c/synthetic001`];
 const child=spawn(exe,args,{windowsHide:true,stdio:['ignore','ignore','pipe']});let stderr='';child.stderr.on('data',d=>stderr+=d);
 const exited=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));let browser,page;
 try{
  for(let i=0;i<100&&!fs.existsSync(portFile);i++){if(child.exitCode!==null)throw Error('Browser exited: '+stderr);await sleep(100);}
  assert(fs.existsSync(portFile),'No isolated debugging endpoint: '+stderr);
  const [port,endpoint]=fs.readFileSync(portFile,'utf8').trim().split(/\r?\n/);
  browser=await connection(`ws://127.0.0.1:${port}${endpoint}`);
  if(setup){
   console.log(JSON.stringify({stage:'load-unpacked-via-UI',kind,profile,extension,pid:child.pid}));
   let installed=false;
   for(let i=0;i<300&&!installed;i++){
    const targets=await browser.call('Target.getTargets');installed=targets.targetInfos.some(t=>t.type==='service_worker'&&t.url.endsWith('/worker.js'));
    if(!installed)await sleep(1000);
   }
   assert(installed,'Test extension was not loaded through supported UI');
   const app=spawn(exe,[`--user-data-dir=${profile}`,`--app=${origin}/c/synthetic001`],{windowsHide:true,stdio:'ignore'});
   await new Promise((resolve,reject)=>{app.once('error',reject);app.once('exit',code=>code===0?resolve():reject(Error('App launch failed '+code)));});
  }
  let target;
  for(let i=0;i<100&&!target;i++){target=(await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page'&&t.url.startsWith(origin));if(!target)await sleep(100);}
  assert(target,'No app page');page=await connection(target.webSocketDebuggerUrl);
  const evaluate=async expression=>{const r=await page.call('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const wait=async expr=>{for(let i=0;i<100;i++){if(await evaluate(expr))return;await sleep(100);}throw Error('Fixture timeout: '+JSON.stringify(await evaluate('({url:location.href,ready:document.readyState,html:document.documentElement.outerHTML})')));};
  await wait('document.querySelector("#result")?.dataset.ready === "true"');
  if(phase==='write'){
   await evaluate(`(()=>{const e=document.getElementById('prompt-textarea');e.textContent='synthetic message';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
   await wait('JSON.parse(document.getElementById("result").textContent).writes >= 1');
   await evaluate('document.getElementById("clear").click()');
   await wait('document.getElementById("result").dataset.cleared === "true"');
  }
  const result=await evaluate('({state:JSON.parse(document.getElementById("result").textContent),group:document.getElementById("result").dataset.group||null})');
  const version=await browser.call('Browser.getVersion');
  assert.equal(result.state.window.type,'popup','--app did not produce an app popup');assert(result.state.window.extension,'Extension did not run');
  const row={kind,phase,pid:child.pid,args,version:version.product,...result};rows.push(row);
  await browser.call('Browser.close').catch(()=>{});
  const exit=await Promise.race([exited,sleep(10000).then(()=>null)]);assert(exit,'Browser did not exit');row.exit=exit;
  console.log(JSON.stringify(row));return row;
 }catch(error){
  rows.push({kind,phase,pid:child.pid,error:error.message,requests:[...requests],stderr,targets:browser?await browser.call('Target.getTargets').catch(()=>null):null});throw error;
 }finally{page?.close();browser?.close();if(child.exitCode===null){child.kill();await exited;}write(output,'results.json',JSON.stringify(rows,null,2));}
}
try{
 for(const kind of ['baseline','fixed']){
  const ext=prepare(kind);await launch(kind,'write',ext);const result=await launch(kind,'read',ext);
  assert.equal(result.state.text,kind==='baseline'?'synthetic message':'');
  assert.equal(JSON.parse(result.group).draft,kind==='baseline'?'synthetic message':'');
  if(kind==='fixed')assert(result.state.backups.includes('synthetic message'));
  const second=await launch(kind,'read-again',ext);assert.equal(second.state.text,result.state.text);
 }
 console.log('PASS component-extension app restart: '+output);
}finally{server.close();console.log('Artifacts: '+output);}
