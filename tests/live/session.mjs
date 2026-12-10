import fs from 'node:fs';import path from 'node:path';import {chromium,expect} from '@playwright/test';
import {recordContext} from '../browser/evidence.mjs';import {fileTree,sha256,acquireLock} from '../../scripts/qa/contracts.mjs';import {NativeSite,SITE,checkURL} from './native.mjs';import {SplitView} from './split-view.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function alive(pid){try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}}
export class LiveSession{
 constructor({config,run,caseRecord,directory,profileName='candidate',mode='ON',windowMode='normal'}){Object.assign(this,{config,run,caseRecord,directory,profileName,mode,windowMode});this.profile=config.profiles[profileName];this.epoch=0;this.bindings=new Map();this.unlock=acquireLock(this.profile.directory+'.qa-lock',{runId:run.runId,caseId:caseRecord.id});}
 async start(url=SITE+'/'){
  checkURL(url);this.startURL=url;const p=this.profile,extension=p.kind!=='BASE';
  if(extension&&p.channel==='chrome'&&!p.manuallyInstalledExtensionId)throw Error('ENVIRONMENT: install the frozen candidate using Chrome extensions UI before compatibility testing');
  const args=['--disable-sync','--no-first-run',...(this.windowMode==='app-mode'?['--app='+url]:[])];
  // Branded Chrome uses a manually installed unpacked extension; unsupported
  // side-loading flags are restricted to bundled Chromium.
  if(extension&&p.channel==='chromium')args.push('--disable-extensions-except='+p.extension,'--load-extension='+p.extension);
  this.context=await chromium.launchPersistentContext(p.directory,{channel:p.channel,headless:false,chromiumSandbox:true,args,ignoreDefaultArgs:[...(extension?['--disable-extensions']:[]),...(this.windowMode==='app-mode'?['about:blank']:[])],viewport:{width:1440,height:1000},timeout:20000});
  const browser=this.context.browser();if(!browser)throw Error('ENVIRONMENT: owned browser process inspection unavailable');const cdp=await browser.newBrowserCDPSession();
  const processes=await cdp.send('SystemInfo.getProcessInfo');this.pid=processes.processInfo.find(p=>p.type==='browser')?.id;if(!Number.isInteger(this.pid))throw Error('ENVIRONMENT: owned browser PID unavailable');
  const command=await cdp.send('Browser.getBrowserCommandLine');if(this.windowMode==='app-mode'&&!command.arguments.includes('--app='+url))throw Error('ENVIRONMENT: app-mode flag missing');
  const actualProfile=command.arguments.find(a=>a.startsWith('--user-data-dir='))?.slice('--user-data-dir='.length);if(!actualProfile||fs.realpathSync(actualProfile)!==fs.realpathSync(p.directory)||!command.arguments.includes('--disable-sync'))throw Error('PROFILE_SCOPE: actual browser profile/sync does not match QA configuration');await cdp.detach();
  this.extensionId=null;
  if(extension){const w=this.context.serviceWorkers()[0]||await this.context.waitForEvent('serviceworker',{timeout:15000});this.extensionId=new URL(w.url()).host;
   if(this.windowMode==='app-mode'){
    const types=await w.evaluate(async()=> (await chrome.windows.getAll()).map(win=>win.type));
    if(types.length!==1||!['app','popup'].includes(types[0]))throw Error('ENVIRONMENT: owned browser did not open a unique app window');
   }
   const files=fileTree(p.extension,'.');const actual=await w.evaluate(async names=>{
    const result=[];for(const name of names){const response=await fetch(chrome.runtime.getURL(name));result.push({name,bytes:Array.from(new Uint8Array(await response.arrayBuffer()))});}return {id:chrome.runtime.id,files:result};
   },files);
   for(const f of actual.files)if(sha256(Buffer.from(f.bytes))!==sha256(fs.readFileSync(path.join(p.extension,f.name))))throw Error('INSTALLED_CANDIDATE_MISMATCH');
   this.installedFiles=Object.fromEntries(actual.files.map(f=>[f.name,sha256(Buffer.from(f.bytes))]));
   if(p.manuallyInstalledExtensionId&&actual.id!==p.manuallyInstalledExtensionId)throw Error('INSTALLED_CANDIDATE_MISMATCH: Chrome extension ID');
  }
  this.run.chromeVersion=browser.version();this.page=this.context.pages().find(page=>page.url()===url)||this.context.pages()[0];
  if(!this.page&&this.windowMode==='app-mode')this.page=await this.context.waitForEvent('page',{timeout:12000});
  this.page??=await this.context.newPage();this.page.setDefaultTimeout(12000);
  if(this.windowMode==='app-mode')await this.page.waitForURL(url,{waitUntil:'domcontentloaded'});
  else if(this.page.url()!==url)await this.page.goto(url,{waitUntil:'domcontentloaded'});
  checkURL(this.page.url());this.native=new NativeSite(this.page);await this.native.qaAccount(this.config.qaAccountHash);
  if(this.page.url()!==url)throw Error('OUTCOME_UNKNOWN: starting page did not match its expected URL');
  this.epoch++;
  if(this.caseRecord.id!=='SEED'){
   const info={title:this.caseRecord.id,retry:0,outputPath:(...parts)=>path.join(this.directory,this.profileName+'-'+this.mode,...parts)};
   this.recorder=await recordContext(this.context,info,this.epoch,{runId:this.run.runId,sourceHash:this.run.sourceHash,testSuiteHash:this.run.testSuiteHash,packageHash:this.run.packageHash,caseId:this.caseRecord.id,profileId:p.profileId,extensionId:this.extensionId,mode:this.mode,windowMode:this.windowMode,origin:SITE,runnerKind:'authenticated-live',browserVersion:browser.version()},{liveTarget:this.page,liveURL:url});
   if(extension)fs.writeFileSync(path.join(this.recorder.directory,'extension-runtime.json'),JSON.stringify({extensionId:this.extensionId,files:this.installedFiles},null,2));
  }
  this.split=new SplitView(this.page);if(extension){if(this.mode==='ON')await this.split.on();else await this.split.off();}
  if(this.mode==='ON')await expect(this.split.frame().locator('#prompt-textarea')).toBeVisible();
  return this;
 }
 ui(n=0){return new NativeSite(this.mode==='ON'?this.split.frame(n):this.page,async()=>{const expected=this.mode==='ON'?this.bindings.get(n):this.startURL,actual=this.mode==='ON'?await this.frameURL(n):this.page.url();if(!expected||actual!==expected)throw Error('OUTCOME_UNKNOWN: native mutation target does not match its bound synthetic conversation');checkURL(actual);},(kind,value)=>this.recordAction(kind,value));}
 recordAction(kind,value){
  fs.mkdirSync(this.directory,{recursive:true,mode:0o700});
  const entry={at:new Date().toISOString(),runId:this.run.runId,caseId:this.caseRecord.id,epoch:this.epoch,kind,digest:sha256(value),state:'BEFORE_DISPATCH'};
  fs.appendFileSync(path.join(this.directory,'actions.private.jsonl'),JSON.stringify(entry)+'\n',{mode:0o600,flush:true});
 }
 async nativeFrame(n=0){
  const handle=await this.split.pane(n).locator('iframe').elementHandle();
  const frame=await handle?.contentFrame();
  if(!frame)throw Error('OUTCOME_UNKNOWN: owned conversation frame unavailable');
  return frame;
 }
 async frameURL(n=0){return (await this.nativeFrame(n)).url();}
 async findPane(url){let result=-1;await expect.poll(async()=>{for(let n=0;n<await this.split.panes().count();n++){const element=await this.split.pane(n).locator('iframe').elementHandle();const frame=element&&await element.contentFrame();if(frame?.url()===url){result=n;return n;}}return -1;}).toBeGreaterThanOrEqual(0);this.bindings.set(result,url);return result;}
 async bindNew(n){const url=await this.frameURL(n);const u=new URL(url);if(u.origin!==SITE||!/^(\/|\/g\/g-p-[\w-]+\/project)$/.test(u.pathname))throw Error('OUTCOME_UNKNOWN: new-chat pane already has an unexpected conversation');this.bindings.set(n,url);}
 async adoptCreated(n,marker){const url=await this.frameURL(n);if(!url.startsWith(SITE+'/')||!url.includes('/c/')||!(await new NativeSite(this.split.frame(n)).messages()).some(text=>text.trim()===marker))throw Error('OUTCOME_UNKNOWN: new conversation identity not confirmed');this.bindings.set(n,url);return url;}
 async resetForCase(){
  if(this.mode!=='ON')return;const known=Object.values(this.config.fixtures.chats).map(c=>c.url);
  for(let n=await this.split.panes().count()-1;n>=0;n--){const url=await this.frameURL(n),ui=new NativeSite(this.split.frame(n));const text=await ui.composer().count()?await ui.composer().textContent():'';const messages=await ui.messages();if(text&&!text.startsWith('SV QA '))throw Error('OUTCOME_UNKNOWN: unowned draft in QA profile');if(!known.includes(url)&&url!==SITE+'/'&&!this.config.fixtures.projects.some(p=>p.url===url)&&!messages.some(t=>t.startsWith('SV QA ')))throw Error('OUTCOME_UNKNOWN: unowned conversation in QA profile');await this.split.pane(n).getByRole('button',{name:'この列を閉じる',exact:true}).click();}
  const normal=this.config.fixtures.chats.normal.url;const link=this.page.locator(`a[href="${new URL(normal).pathname}"]`);if(await link.count()!==1)throw Error('SITE_CHANGED: unique synthetic fixture entry unavailable');await link.click();await this.findPane(normal);await expect(this.split.panes()).toHaveCount(1);
 }
 async independent(url){checkURL(url);const page=await this.context.newPage();await page.goto(url,{waitUntil:'domcontentloaded'});if(page.url()!==url)throw Error('OUTCOME_UNKNOWN: independent page did not match its bound URL');await new SplitView(page).off();const site=new NativeSite(page);await site.authenticated();return {page,site};}
 async beforeImmediateClose(){await this.recorder.finish('trace checkpoint before immediate shutdown probe');this.recorder=null;this.boundary={recordingStoppedAt:new Date().toISOString()};}
 async shutdown(){
  const previousPid=this.pid,previousProfileId=this.profile.profileId,previousExtensionId=this.extensionId;
  let captureError;try{if(this.recorder)await this.recorder.finish('owned browser shutdown');}catch(e){captureError=e;}finally{this.recorder=null;}
  const requestedAt=new Date().toISOString();try{await this.context?.close();this.context=null;}catch(e){e.cause=captureError;throw e;}
  if(previousPid){const deadline=Date.now()+5000;while(alive(previousPid)&&Date.now()<deadline)await delay(50);if(alive(previousPid))throw Error('ENVIRONMENT: owned browser process did not exit');}
  if(this.boundary){fs.writeFileSync(path.join(this.directory,'boundary-actions.json'),JSON.stringify({...this.boundary,closeRequestedAt:requestedAt,ownedProcessExitedAt:new Date().toISOString()},null,2));this.boundary=null;}
  if(captureError)throw captureError;return {ownedProcessExited:true,previousPid,previousProfileId,previousExtensionId};
 }
 async restart(){const evidence=await this.shutdown();await this.start(this.startURL);if(this.mode==='ON')await this.findPane(this.startURL);return {...evidence,currentProfileId:this.profile.profileId,currentExtensionId:this.extensionId};}
 safeToUnlock(){return !this.context&&(!this.pid||!alive(this.pid));}
 async close(){try{if(this.context)await this.shutdown();}finally{if(this.safeToUnlock())this.unlock();}}
 async replaceWith(directory){
  if(this.context)throw Error('ENVIRONMENT: close owned browser before replacing installation');
  const target=path.resolve(this.profile.extension);if(!target.startsWith(fs.realpathSync(this.config.root)+path.sep)||fs.realpathSync(target)!==target)throw Error('PROFILE_SCOPE: installation replacement rejected');
  for(const file of fileTree(target,'.'))fs.unlinkSync(path.join(target,file));fs.cpSync(directory,target,{recursive:true});
 }
}
