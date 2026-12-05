import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';
import fs from 'node:fs';
const soft=expect.configure({soft:true});

// A site-owned opener/closer and the already-supported native rail markers.
// No extension state, hooks or synthetic extension messages are used.
async function sidebar(page,{collapsed=false,entirelyHidden=false,noOp=false}={}){
 await page.evaluate(({collapsed,entirelyHidden,noOp})=>{
  const aside=document.querySelector('aside'),nav=aside.querySelector('nav');aside.classList.add('app-shell-left-panel');
  aside.style.cssText='display:flex;position:fixed;left:0;top:0;width:316px;height:100vh;margin:0;padding:0;overflow:hidden;background:#eee';
  const wrapper=document.createElement('div');wrapper.style.cssText='display:flex;width:100%;height:100%;min-width:0';
  const rail=document.createElement('div');rail.setAttribute('data-app-navigation-rail','');rail.style.cssText='width:56px;min-width:56px;height:100%;background:#ddd';
  const close=document.createElement('button');close.id='review-native-close';close.setAttribute('aria-label','Close sidebar');close.textContent='Close';close.style.cssText='width:52px;padding:4px';rail.append(close);
  const list=document.createElement('div');list.id='review-native-list';list.setAttribute('data-slate-sidebar-content','');list.style.cssText='width:260px;min-width:260px;height:100%;overflow:auto';list.append(nav);wrapper.append(rail,list);aside.replaceChildren(wrapper);
  const opener=document.createElement('button');opener.id='review-native-open';opener.dataset.testid='open-sidebar-button';opener.setAttribute('aria-label','Open sidebar');opener.textContent='Open sidebar';document.querySelector('header').prepend(opener);
  window.reviewNativeEvents={open:0,close:0};
  const set=value=>{list.toggleAttribute('data-sidebar-collapsed',value);list.hidden=value;aside.style.width=value?'56px':'316px';aside.style.display=value&&entirelyHidden?'none':'flex';aside.setAttribute('data-app-shell-sidebar-open',String(!value));opener.hidden=!value;close.setAttribute('aria-expanded',String(!value));};
  opener.onclick=()=>{window.reviewNativeEvents.open++;if(!noOp)set(false);};close.onclick=()=>{window.reviewNativeEvents.close++;set(true);};set(collapsed);
 },{collapsed,entirelyHidden,noOp});
}
async function visible(page){return page.evaluate(()=>{
 const list=document.querySelector('#review-native-list'),link=document.querySelector('#history-fixture001'),r=list.getBoundingClientRect(),lr=link.getBoundingClientRect(),style=getComputedStyle(list),root=document.querySelector('#cgww-host').shadowRoot,board=root.querySelector('.board').getBoundingClientRect();
 const hit=document.elementFromPoint(lr.left+Math.min(20,lr.width/2),lr.top+Math.min(15,lr.height/2));
 return {readable:r.width>=175&&r.height>100&&style.display!=='none'&&style.visibility!=='hidden'&&!!link.getClientRects().length&&(hit===link||link.contains(hit)),list:{left:r.left,right:r.right,width:r.width,height:r.height,display:style.display,visibility:style.visibility,hidden:list.hidden},boardLeft:board.left,topId:hit?.id,events:{...window.reviewNativeEvents}};
});}
async function seed(target){await target.locator('#prompt-textarea').fill('Preserve the original unsent text');await target.locator('#native-upload').setInputFiles({name:'preserved.txt',mimeType:'text/plain',buffer:Buffer.from('Always-visible native sidebar attachment')});await target.locator('#native-upload').evaluate(e=>{window.reviewPreserved={doc:document,editor:document.querySelector('#prompt-textarea'),file:e.files[0]};});}
async function retained(target){return target.locator('#native-upload').evaluate(async e=>({sameDocument:window.reviewPreserved.doc===document,sameEditor:window.reviewPreserved.editor===document.querySelector('#prompt-textarea'),sameFile:window.reviewPreserved.file===e.files[0],text:document.querySelector('#prompt-textarea').textContent,bytes:await e.files[0]?.text()}));}
const preserved={sameDocument:true,sameEditor:true,sameFile:true,text:'Preserve the original unsent text',bytes:'Always-visible native sidebar attachment'};
function record(info,name,value){fs.writeFileSync(info.outputPath(name+'.json'),JSON.stringify(value,null,2));}

for(const entirelyHidden of [false,true])test(`SIDEBAR-ALWAYS-${entirelyHidden?'002':'001'} split reveals the native ${entirelyHidden?'hidden':'collapsed'} sidebar without changing source draft or file`,async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page,{collapsed:true,entirelyHidden});await seed(f.page);expect((await visible(f.page)).readable).toBe(false);
  await split(f.page);await soft.poll(async()=>(await visible(f.page)).readable,{timeout:2500}).toBe(true);
  const state=await visible(f.page);record(info,'after-split',state);await f.page.screenshot({path:info.outputPath('after-split.png')});
  expect.soft(state.boardLeft).toBeGreaterThanOrEqual(215);expect.soft(state.events.open).toBeLessThanOrEqual(1);expect(await retained(f.page)).toEqual(preserved);
 }finally{await f.close();}
});

test('SIDEBAR-ALWAYS-003 native close stays locked while the extension can hide only its display region',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page);const frame=await split(f.page);await seed(frame);await saved(f.page);expect((await visible(f.page)).readable).toBe(true);
  const nativeCloseControl=f.page.locator('#review-native-close');await expect(nativeCloseControl).toBeDisabled();
  const closeRect=await nativeCloseControl.boundingBox();await f.page.mouse.click(closeRect.x+closeRect.width/2,closeRect.y+closeRect.height/2);
  await nativeCloseControl.dispatchEvent('click',{bubbles:true,cancelable:true});
  await nativeCloseControl.dispatchEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true});
  await nativeCloseControl.dispatchEvent('keydown',{key:' ',code:'Space',bubbles:true,cancelable:true});
  expect(await f.page.evaluate(()=>window.reviewNativeEvents.close)).toBe(0);expect((await visible(f.page)).readable).toBe(true);const nativeClose=await visible(f.page);
  // Explicit user request: hide the allocated region, retaining native open state.
  const extensionToggle=f.page.locator('#cgww-host .overlay-sidebar');await extensionToggle.click();
  await expect(f.page.locator('#app-shell-sidebar')).toBeHidden();
  await expect(f.page.locator('#app-shell-sidebar')).toHaveAttribute('data-app-shell-sidebar-open','true');
  const extensionClose=await visible(f.page);expect(extensionClose.boardLeft).toBe(40);expect(extensionClose.events.close).toBe(0);expect(await retained(frame)).toEqual(preserved);
  await extensionToggle.click();await soft.poll(async()=>(await visible(f.page)).readable,{timeout:2500}).toBe(true);
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  // Native UI can be expanded once for this assertion; main must then honor close.
  const opener=f.page.locator('#review-native-open');if(await opener.isVisible())await opener.click();await expect(nativeCloseControl).toBeEnabled();await nativeCloseControl.click();expect(await f.page.evaluate(()=>window.reviewNativeEvents.close)).toBe(1);const count=await f.page.evaluate(()=>window.reviewNativeEvents.open);
  await f.page.waitForTimeout(600);expect((await visible(f.page)).readable).toBe(false);expect(await f.page.evaluate(()=>window.reviewNativeEvents.open)).toBe(count);expect(await retained(frame)).toEqual(preserved);
  record(info,'close-behavior',{nativeClose,extensionClose,main:await visible(f.page)});
 }finally{await f.close();}
});

test('SIDEBAR-ALWAYS-004 an unresponsive native opener is attempted at most once per unchanged hidden episode',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page,{collapsed:true,noOp:true});const frame=await split(f.page);await seed(frame);
  // Repeated native DOM churn must not create repeated programmatic clicks.
  for(let i=0;i<5;i++){await f.page.locator('#review-native-list').evaluate((e,i)=>e.style.outlineWidth=i+'px',i);await f.page.waitForTimeout(100);}
  await f.page.waitForTimeout(600);const state=await visible(f.page);record(info,'bounded-opener',state);expect(state.events.open).toBeLessThanOrEqual(1);expect(await retained(frame)).toEqual(preserved);
 }finally{await f.close();}
});

test('SIDEBAR-ALWAYS-005 old imported hide and unpin preferences do not hide native navigation in split',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page,{collapsed:true});await seed(f.page);
  const id=await (await f.worker()).evaluate(()=>chrome.runtime.id),options=await f.context.newPage();await options.goto(`chrome-extension://${id}/options.html`);await expect(options.locator('#import-settings')).toBeEnabled();
  options.once('dialog',dialog=>dialog.accept());await options.locator('#import-file').setInputFiles({name:'legacy-settings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({kind:'ChatGPTWideWorkspaceSettings',schemaVersion:1,settings:{sidebarVisible:false,keepMasterSidebar:false,sidebarWidth:370}}))});
  await expect(options.locator('#status')).toContainText('設定のみを読み込みました');
  const imported=await options.evaluate(async()=>{const v=await chrome.storage.local.get('cgww.v1.preferences');return v['cgww.v1.preferences'];});expect(imported.sidebarVisible).toBe(false);expect(imported.keepMasterSidebar).toBe(false);expect(imported.sidebarWidth).toBe(370);await options.close();await f.page.bringToFront();
  await split(f.page);await soft.poll(async()=>(await visible(f.page)).readable,{timeout:2500}).toBe(true);const after=await visible(f.page);record(info,'legacy-preferences',{imported:{sidebarVisible:imported.sidebarVisible,keepMasterSidebar:imported.keepMasterSidebar,sidebarWidth:imported.sidebarWidth},after});
  expect.soft(after.boardLeft).toBe(410);expect.soft(after.events.open).toBeLessThanOrEqual(1);expect(await retained(f.page)).toEqual(preserved);
 }finally{await f.close();}
});
test('SIDEBAR-ALWAYS-006 unavailable native history remains original without a substitute or repeated automatic opening',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page,{collapsed:true,noOp:true});const frame=await split(f.page);await seed(frame);
  const dock=f.page.locator('#cgww-host .dock');await expect(dock).toHaveCount(0);
  for(let i=0;i<5;i++){await f.page.locator('#review-native-list').evaluate((e,i)=>e.style.outlineWidth=i+'px',i);await f.page.waitForTimeout(100);}
  const state=await visible(f.page);record(info,'native-only',{state,substituteCount:await dock.count()});expect(state.events.open).toBeLessThanOrEqual(1);
  expect(await retained(frame)).toEqual(preserved);
 }finally{await f.close();}
});
test('SIDEBAR-ALWAYS-007 unchanged unavailable native history does not re-click when sidebar DOM temporarily unmounts',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page,{collapsed:true,noOp:true});const frame=await split(f.page);await seed(frame);await f.page.waitForTimeout(300);const initial=await f.page.evaluate(()=>window.reviewNativeEvents.open);
  for(let i=0;i<3;i++){
   await f.page.evaluate(()=>{window.reviewDetachedSidebar=document.querySelector('aside');window.reviewDetachedSidebar.remove();});await f.page.waitForTimeout(150);
   await f.page.evaluate(()=>document.body.prepend(window.reviewDetachedSidebar));await f.page.waitForTimeout(150);
  }
  const state=await visible(f.page);record(info,'dom-gap',{initial,state});expect(state.events.open).toBeLessThanOrEqual(1);expect(await retained(frame)).toEqual(preserved);
 }finally{await f.close();}
});


test('SIDEBAR-ALWAYS-008 split renders retained history while preserving the original collapsed preference',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await sidebar(f.page,{collapsed:true});
  const frame=await split(f.page);await seed(frame);const original=await retained(frame);
  await expect(f.page.locator('#review-native-list')).toBeVisible();
  await expect(f.page.locator('#app-shell-sidebar')).toHaveAttribute('data-app-shell-sidebar-open','false');
  expect(await f.page.evaluate(()=>window.reviewNativeEvents)).toEqual({open:0,close:0});
  await f.page.locator('#cgww-host .overlay-sidebar').click();
  await expect(f.page.locator('#app-shell-sidebar')).toBeHidden();
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(f.page.locator('#app-shell-sidebar')).toHaveAttribute('data-app-shell-sidebar-open','false');
  expect(await retained(frame)).toEqual(original);
  await expect(f.page.locator('#cgww-master-pin')).toHaveCount(0);
  await expect(f.page.locator('[data-cgww-master-sidebar]')).toHaveCount(0);
  await expect(f.page.locator('#review-native-close')).toBeEnabled();
 }finally{await f.close();}
});
