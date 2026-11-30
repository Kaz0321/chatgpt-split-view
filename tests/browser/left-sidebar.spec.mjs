import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';
import fs from 'node:fs';

// Site-side DOM contract only: no production hooks or product state edits.
// This models a compensated native flex shell with a clipped, retained list.
// It is not a claim of current authenticated ChatGPT markup.
async function nativeShell(page,collapsed=false){
 await page.evaluate(collapsed=>{
  const aside=document.querySelector('aside'),nav=aside.querySelector('nav');
  aside.classList.add('app-shell-left-panel');
  aside.style.cssText='display:flex;position:fixed;left:-56px;top:0;bottom:0;margin-left:56px;padding:8px;box-sizing:content-box;width:316px;height:100vh;overflow:hidden;background:#f0f0f0';
  const wrapper=document.createElement('div');wrapper.id='review-shell-wrapper';wrapper.style.cssText='display:flex;width:316px;max-width:100%;height:100%;min-width:0;overflow:visible';
  const rail=document.createElement('div');rail.id='review-native-rail';rail.setAttribute('data-app-navigation-rail','');rail.style.cssText='width:56px;min-width:56px;height:100%;background:#ddd';
  const hover=document.createElement('button');hover.id='review-hover';hover.textContent='?';hover.setAttribute('aria-label','Native help');hover.style.cssText='width:44px;height:44px;margin:4px';
  const show=()=>{document.querySelector('#review-tooltip')?.remove();const tip=document.createElement('div');tip.id='review-tooltip';tip.setAttribute('role','tooltip');tip.textContent='Native sidebar help remains readable';tip.style.cssText='position:fixed;left:'+(aside.getBoundingClientRect().right-12)+'px;top:70px;width:220px;height:60px;padding:10px;background:#192435;color:white;z-index:50';document.body.append(tip);};
  hover.addEventListener('pointerenter',show);hover.addEventListener('focus',show);hover.addEventListener('pointerleave',()=>document.querySelector('#review-tooltip')?.remove());hover.addEventListener('blur',()=>document.querySelector('#review-tooltip')?.remove());rail.append(hover);
  const content=document.createElement('div');content.id='review-native-list';content.setAttribute('data-slate-sidebar-content','');content.style.cssText='width:260px;min-width:260px;height:100%;overflow-x:hidden;overflow-y:auto';
  const filler=document.createElement('div');filler.style.cssText='height:1500px;background:linear-gradient(#eee,#ccc)';content.append(nav,filler);wrapper.append(rail,content);aside.replaceChildren(wrapper);
  if(collapsed){aside.style.width='56px';content.setAttribute('data-sidebar-collapsed','');content.style.visibility='hidden';}
 },collapsed);
}
async function snapshot(page){return page.evaluate(()=>{
 const aside=document.querySelector('aside'),s=getComputedStyle(aside),r=aside.getBoundingClientRect();
 const root=document.querySelector('#cgww-host')?.shadowRoot,board=root?.querySelector('.board')?.getBoundingClientRect();
 return {sidebar:{left:r.left,right:r.right,width:r.width,client:aside.clientWidth,scroll:aside.scrollWidth,overflowX:s.overflowX,overflowY:s.overflowY,margin:s.marginLeft,padding:s.paddingLeft},board:board?{left:board.left,right:board.right}:null,effectiveXScroll:['auto','scroll'].includes(s.overflowX)&&aside.scrollWidth>aside.clientWidth};
});}
function record(info,name,value){fs.writeFileSync(info.outputPath(name+'.json'),JSON.stringify(value,null,2));}

for(const collapsed of [false,true])test(`LEFT-SIDEBAR-${collapsed?'002':'001'} native ${collapsed?'collapsed':'expanded'} shell has no extension-induced gap or horizontal scrollbar`,async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});try{
  await nativeShell(f.page,collapsed);const baseline=await snapshot(f.page);expect(baseline.sidebar.left).toBe(0);expect(baseline.effectiveXScroll).toBe(false);
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Keep sidebar review draft');
  const after=await snapshot(f.page);record(info,'geometry',{baseline,after});await f.page.screenshot({path:info.outputPath('split.png')});
  expect.soft(after.sidebar.left).toBe(40);expect.soft(after.sidebar.right).toBe(after.board.left);expect.soft(after.effectiveXScroll).toBe(false);
  if(!collapsed){const list=f.page.locator('#review-native-list');await list.evaluate(e=>e.scrollTop=120);expect(await list.evaluate(e=>e.scrollTop)).toBe(120);await list.evaluate(e=>e.scrollTop=0);await f.page.locator('#search-open').click();await expect(f.page.getByRole('dialog',{name:'チャット検索',exact:true})).toBeVisible();await f.page.locator('#cancel').click();}
  await expect(frame.locator('#prompt-textarea')).toHaveText('Keep sidebar review draft');
 }finally{await f.close();}
});

test('LEFT-SIDEBAR-003 native hover tooltip is actually visible over the split board',async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});try{
  await nativeShell(f.page,false);await split(f.page);const trigger=f.page.locator('#review-hover');await trigger.hover();const tip=f.page.locator('#review-tooltip');await expect(tip).toBeVisible();
  const observation=await tip.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.right-30,y=r.top+25,top=document.elementFromPoint(x,y);return {tooltip:{left:r.left,right:r.right,top:r.top,bottom:r.bottom,z:getComputedStyle(e).zIndex},point:{x,y},topId:top?.id,visibleAtPoint:top===e||e.contains(top)};});
  record(info,'tooltip',observation);await f.page.screenshot({path:info.outputPath('native-tooltip.png')});expect(observation.visibleAtPoint).toBe(true);
  await f.page.mouse.move(900,800);await expect(tip).toHaveCount(0);await trigger.focus();await expect(tip).toBeVisible();await f.page.locator('#new-chat').focus();await expect(tip).toHaveCount(0);
 }finally{await f.close();}
});

test('LEFT-SIDEBAR-004 repeated main transitions retain rail positions and put split beside native logo',async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});try{
  await f.page.evaluate(()=>{const row=document.createElement('div');row.id='review-logo-row';row.style.cssText='display:flex;align-items:center;height:44px;gap:8px';const logo=document.createElement('a');logo.id='review-logo';logo.href='/';logo.setAttribute('aria-label','ChatGPT');logo.textContent='ChatGPT';logo.style.cssText='display:block;width:72px;height:32px;margin:0';row.append(logo);document.querySelector('aside').prepend(row);});
  await split(f.page);await saved(f.page);const page=await f.restart();const frame=page.frameLocator('#cgww-host iframe').first();await frame.locator('#prompt-textarea').waitFor();const editor=await frame.locator('#prompt-textarea').elementHandle();await frame.locator('#prompt-textarea').fill('Do not remount my editor');
    await page.evaluate(()=>{const row=document.createElement('div');row.id='review-logo-row';row.style.cssText='display:flex;align-items:center;height:44px;gap:8px';const logo=document.createElement('a');logo.id='review-logo';logo.href='/';logo.setAttribute('aria-label','ChatGPT');logo.textContent='ChatGPT';logo.style.cssText='display:block;width:72px;height:32px;margin:0';row.append(logo);document.querySelector('aside').prepend(row);});
  const position=()=>page.locator('#cgww-host .overlay > button').evaluateAll(elements=>elements.map(e=>({class:e.className,y:e.getBoundingClientRect().y})));const original=await position(),observations=[];
  for(let i=0;i<3;i++){await page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();const back=page.locator('#cgww-return button');const main={text:await back.textContent(),previous:await page.locator('#cgww-return').evaluate(e=>e.previousElementSibling?.id)};expect.soft(main.text).toBe('分割');expect.soft(main.previous).toBe('review-logo');await back.click();const returned=await position();observations.push({main,returned});expect.soft(returned).toEqual(original);expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Do not remount my editor');}
  record(info,'toggle-positions',{original,observations});
 }finally{await f.close();}
});
