import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';
import fs from 'node:fs';
const soft=expect.configure({soft:true});

// Existing native sidebar markers are optional. Labels reproduce the observed
// Japanese AX strings, and English isolates measurement from localization.
async function nativeSidebar(page,{collapsed=false,markers=false,language='ja',roleControl=false,singleToggle=false}={}){
 await page.evaluate(({collapsed,markers,language,roleControl,singleToggle})=>{
  const aside=document.querySelector('aside'),nav=aside.querySelector('nav');aside.classList.add('app-shell-left-panel');aside.style.cssText='position:fixed;left:0;top:0;width:316px;height:100vh;margin:0;padding:0;overflow:hidden;background:#eee';
  const wrapper=document.createElement('div');wrapper.style.cssText='display:flex;width:100%;height:100%';
  const rail=document.createElement('div');rail.style.cssText='width:56px;min-width:56px;height:100%;background:#ddd';if(markers)rail.setAttribute('data-app-navigation-rail','');
  const content=document.createElement('div');content.id='review-native-content';content.style.cssText='min-width:260px;width:260px;height:100%;overflow:auto';if(markers)content.setAttribute('data-slate-sidebar-content','');content.append(nav);wrapper.append(rail,content);aside.replaceChildren(wrapper);
  const openLabel=language==='ja'?'サイドバーを表示する':'Open sidebar',closeLabel=language==='ja'?'サイドバーを非表示にする':'Close sidebar';
  const createControl=id=>{const e=document.createElement(roleControl?'div':'button');e.id=id;if(roleControl){e.setAttribute('role','button');e.tabIndex=0;}e.style.cssText='width:48px;min-height:40px;padding:4px;background:#fff;border:1px solid #777';const icon=document.createElement('span');icon.textContent='◧';icon.setAttribute('aria-hidden','true');e.append(icon);return e;};
  const opener=createControl('review-native-open'),close=createControl('review-native-close');opener.setAttribute('aria-label',openLabel);close.setAttribute('aria-label',closeLabel);close.setAttribute('aria-disabled','false');rail.append(close);
  const header=document.querySelector('header');header.prepend(opener);
  const unrelated=createControl('review-unrelated');unrelated.setAttribute('aria-label','サイドバーを非表示にする設定');unrelated.textContent='設定';rail.append(unrelated);
  window.reviewSidebarEvents={open:0,close:0,key:0,pointer:0,unrelated:0};let closed=collapsed;
  const set=value=>{closed=value;content.hidden=value;aside.style.width=value?'56px':'316px';if(markers)content.toggleAttribute('data-sidebar-collapsed',value);if(singleToggle){close.setAttribute('aria-label',value?openLabel:closeLabel);opener.hidden=true;}else opener.hidden=!value;};
  window.reviewSidebarSet=set;
  const action=()=>{if(singleToggle&&closed){window.reviewSidebarEvents.open++;set(false);}else{window.reviewSidebarEvents.close++;set(true);}};
  const bindClose=e=>{e.onclick=action;e.onpointerdown=()=>window.reviewSidebarEvents.pointer++;e.onkeydown=event=>{if(!['Enter',' '].includes(event.key))return;window.reviewSidebarEvents.key++;if(roleControl){event.preventDefault();if(event.key==='Enter')action();}};e.onkeyup=event=>{if(roleControl&&event.key===' '){window.reviewSidebarEvents.key++;event.preventDefault();action();}};};bindClose(close);window.reviewBindClose=bindClose;
  opener.onclick=()=>{window.reviewSidebarEvents.open++;set(false);};unrelated.onclick=()=>window.reviewSidebarEvents.unrelated++;
  if(singleToggle){close.style.cssText+=';position:fixed;left:48px;top:0;z-index:2147483645';header.prepend(close);}
  set(collapsed);
 },{collapsed,markers,language,roleControl,singleToggle});
}
async function state(page){return page.evaluate(()=>{
 const content=document.querySelector('#review-native-content'),link=document.querySelector('#history-fixture001'),r=content.getBoundingClientRect(),lr=link.getBoundingClientRect(),hit=document.elementFromPoint(lr.left+Math.min(18,lr.width/2),lr.top+Math.min(12,lr.height/2));
 const close=document.querySelector('#review-native-close');return {hitId:hit?.id,hitTag:hit?.tagName,readable:r.width>=175&&r.height>100&&!!link.getClientRects().length&&(hit===link||link.contains(hit)),events:{...window.reviewSidebarEvents},close:{nativeDisabled:close.disabled??null,aria:close.getAttribute('aria-disabled'),label:close.getAttribute('aria-label')},content:{width:r.width,height:r.height,display:getComputedStyle(content).display},boardLeft:document.querySelector('#cgww-host').shadowRoot.querySelector('.board').getBoundingClientRect().left};
});}
async function seed(target){await target.locator('#prompt-textarea').fill('Keep original draft while locking native navigation');await target.locator('#native-upload').setInputFiles({name:'native-lock.txt',mimeType:'text/plain',buffer:Buffer.from('Exact original attachment bytes')});await target.locator('#native-upload').evaluate(e=>{window.reviewNativeOriginal={document,editor:document.querySelector('#prompt-textarea'),file:e.files[0]};});}
async function retained(target){return target.locator('#native-upload').evaluate(async e=>({document:window.reviewNativeOriginal.document===document,editor:window.reviewNativeOriginal.editor===document.querySelector('#prompt-textarea'),file:window.reviewNativeOriginal.file===e.files[0],text:document.querySelector('#prompt-textarea').textContent,bytes:await e.files[0]?.text()}));}
const original={document:true,editor:true,file:true,text:'Keep original draft while locking native navigation',bytes:'Exact original attachment bytes'};
const record=(info,name,value)=>fs.writeFileSync(info.outputPath(name+'.json'),JSON.stringify(value,null,2));

for(const [id,markers,language]of [['001',true,'ja'],['002',false,'en']])test(`SIDEBAR-LOCK-${id} ${language} ${markers?'retained content renders without changing native preference':'native opener expands markerless collapsed content'}`,async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await nativeSidebar(f.page,{collapsed:true,markers,language});await seed(f.page);expect((await state(f.page)).readable).toBe(false);await split(f.page);
  await soft.poll(async()=>(await state(f.page)).readable,{timeout:2000}).toBe(true);const after=await state(f.page);record(info,'auto-open',after);await f.page.screenshot({path:info.outputPath('auto-open.png')});expect.soft(after.events.open).toBe(markers?0:1);expect(await retained(f.page)).toEqual(original);
 }finally{await f.close();}
});

test('SIDEBAR-LOCK-003 native Japanese close is disabled for pointer and key dispatch in split and restored in main',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await nativeSidebar(f.page);const frame=await split(f.page);await seed(frame);await saved(f.page);const close=f.page.locator('#review-native-close');await expect.soft(close).toBeDisabled({timeout:1500});
  const r=await close.boundingBox();await f.page.mouse.click(r.x+r.width/2,r.y+r.height/2);
  // Dispatch also checks the capture guard; native disabled alone must not be
  // the only protection when a framework delivers an already queued event.
  for(const [type,detail]of [['pointerdown',{button:0}],['click',{button:0}],['keydown',{key:'Enter',code:'Enter'}],['keydown',{key:' ',code:'Space'}]]){await close.dispatchEvent(type,{bubbles:true,cancelable:true,...detail});}
  const after=await state(f.page);record(info,'blocked-close',after);expect.soft(after.events.close).toBe(0);expect.soft(after.events.pointer).toBe(0);expect.soft(after.events.key).toBe(0);expect.soft(after.readable).toBe(true);expect(await retained(frame)).toEqual(original);
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();await expect(close).toBeEnabled();expect(await close.getAttribute('aria-disabled')).toBe('false');
  await f.page.evaluate(()=>window.reviewSidebarSet(false));const before=await f.page.evaluate(()=>window.reviewSidebarEvents.close);await close.focus();await f.page.keyboard.press('Enter');expect(await f.page.evaluate(()=>window.reviewSidebarEvents.close)).toBe(before+1);expect((await state(f.page)).readable).toBe(false);expect(await retained(frame)).toEqual(original);
 }finally{await f.close();}
});

test('SIDEBAR-LOCK-004 role-button close rejects real Enter and Space while similarly labelled settings stays usable',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await nativeSidebar(f.page,{roleControl:true});const frame=await split(f.page);await seed(frame);const close=f.page.locator('#review-native-close');await expect.soft(close).toHaveAttribute('aria-disabled','true',{timeout:1500});
  for(const key of ['Enter','Space']){await f.page.evaluate(()=>window.reviewSidebarSet(false));await close.focus();await f.page.keyboard.press(key);}
  const after=await state(f.page);record(info,'role-keyboard',after);expect.soft(after.events.close).toBe(0);expect.soft(after.events.key).toBe(0);expect.soft(after.readable).toBe(true);
  await f.page.evaluate(()=>window.reviewSidebarSet(false));const unrelated=f.page.locator('#review-unrelated');await expect(unrelated).toBeEnabled();await unrelated.click();expect(await f.page.evaluate(()=>window.reviewSidebarEvents.unrelated)).toBe(1);
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();expect(await close.getAttribute('aria-disabled')).toBe('false');await close.focus();await f.page.keyboard.press('Space');expect((await state(f.page)).readable).toBe(false);expect(await retained(frame)).toEqual(original);
 }finally{await f.close();}
});

test('SIDEBAR-LOCK-005 reused labelled control and replacement restore correctly without changing initially disabled controls',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await nativeSidebar(f.page,{singleToggle:true});const frame=await split(f.page);await seed(frame);const close=f.page.locator('#review-native-close');await expect.soft(close).toBeDisabled({timeout:1500});
  await f.page.evaluate(()=>window.reviewSidebarSet(true));await soft.poll(async()=>(await state(f.page)).readable,{timeout:2000}).toBe(true);await expect.soft(close).toBeDisabled({timeout:1500});
  await f.page.evaluate(()=>{const previous=document.querySelector('#review-native-close');window.reviewPreviousClose=previous;const next=document.createElement('button');next.id=previous.id;next.setAttribute('aria-label','サイドバーを非表示にする');next.style.cssText=previous.style.cssText;next.textContent='◧';window.reviewBindClose(next);previous.replaceWith(next);const disabled=document.createElement('button');disabled.id='review-initial-disabled';disabled.setAttribute('aria-label','サイドバーを非表示にする');disabled.setAttribute('aria-disabled','true');disabled.disabled=true;disabled.textContent='Already disabled';disabled.style.cssText='position:fixed;left:42px;bottom:2px;width:48px;height:40px;z-index:2147483645';document.querySelector('aside').append(disabled);});
  await expect.soft(close).toBeDisabled({timeout:1500});const replaced=await state(f.page);record(info,'replacement',replaced);expect.soft(replaced.readable).toBe(true);expect.soft(replaced.events.open).toBe(1);
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();await expect(close).toBeEnabled();expect(await close.getAttribute('aria-disabled')).toBe(null);await expect(f.page.locator('#review-initial-disabled')).toBeDisabled();expect(await f.page.locator('#review-initial-disabled').getAttribute('aria-disabled')).toBe('true');
  expect(await f.page.evaluate(()=>({disabled:window.reviewPreviousClose.disabled,aria:window.reviewPreviousClose.getAttribute('aria-disabled')}))).toEqual({disabled:false,aria:'false'});await f.page.evaluate(()=>window.reviewSidebarSet(false));await close.click();expect((await state(f.page)).readable).toBe(false);expect(await retained(frame)).toEqual(original);
 }finally{await f.close();}
});


for(const replaced of [false,true])test(`SIDEBAR-LOCK-00${replaced?7:6} initially closed header toggle restores after hidden split${replaced?' and native replacement':''}`,async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  await nativeSidebar(f.page,{singleToggle:true,collapsed:true});
  const frame=await split(f.page);await seed(frame);
  await expect(f.page.locator('#review-native-content')).toBeVisible();
  if(replaced)await f.page.evaluate(()=>{const old=document.querySelector('#review-native-close'),next=old.cloneNode(true);next.disabled=false;next.setAttribute('aria-disabled','false');window.reviewBindClose(next);old.replaceWith(next);});
  await f.page.locator('#cgww-host .overlay-sidebar').click();
  await expect(f.page.locator('aside').first()).toBeHidden();
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(f.page.locator('#review-native-content')).toBeHidden();
  await expect(f.page.locator('#review-native-close')).toBeEnabled();
  expect(await retained(frame)).toEqual(original);
  await f.page.locator('#review-native-close').click();
  await expect(f.page.locator('#review-native-content')).toBeVisible();
 }finally{await f.close();}
});
