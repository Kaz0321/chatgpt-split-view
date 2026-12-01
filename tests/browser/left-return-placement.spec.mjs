import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

// Observed site-owned structure: a wordmark SVG with an accessible title,
// beside native toolbar actions; no labelled logo link or product test hook.
async function toolbar(page,width=260){
 await page.evaluate(width=>{
  const aside=document.querySelector('aside');aside.style.cssText=`position:fixed;inset:0 auto 0 0;width:${width}px;padding:8px;z-index:10`;
  document.querySelector('main > header').style.cssText='display:flex;justify-content:flex-end;gap:8px';
  document.querySelector('#site-toolbar')?.remove();
  const row=document.createElement('div');row.id='site-toolbar';row.className='h-toolbar';
  row.style.cssText='display:flex;align-items:center;justify-content:space-between;height:44px;width:100%';
  row.innerHTML='<div id="site-brand" style="display:flex;align-items:center;flex:0 0 auto"><span><span style="display:flex;align-items:center"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">ChatGPT</span><svg width="64" height="16" aria-hidden="true"><title>ChatGPT</title><rect width="64" height="16" fill="black"/></svg></span></span></div><div id="site-actions" style="display:flex;gap:2px;flex:0 0 auto"></div>';
  for(const name of ['検索','通知','閉じる']){const b=document.createElement('button');b.textContent=name[0];b.setAttribute('aria-label',name);b.style.cssText='display:block;width:32px;height:32px;margin:0;padding:0';b.onclick=()=>{b.dataset.clicks=String(Number(b.dataset.clicks||0)+1);};row.lastElementChild.append(b);}
  aside.prepend(row);
 },width);
}

async function leftAndUsable(page){
 const back=page.locator('#cgww-return button');await expect(back).toBeVisible();
 await expect.poll(async()=>{
  const logo=await page.locator('#site-brand svg').boundingBox(),b=await back.boundingBox(),actions=await page.locator('#site-actions').boundingBox(),row=await page.locator('#site-toolbar').boundingBox();
  const beside=!!b&&!!logo&&!!actions&&b.x>=logo.x+logo.width&&b.x+b.width<=actions.x&&Math.abs((b.y+b.height/2)-(logo.y+logo.height/2))<4;
  const below=!!b&&!!row&&b.y>=row.y+row.height&&Math.abs(b.x-row.x)<2;
  return !!logo&&!!b&&!!actions&&!!row&&(beside||below)&&
   actions.x+actions.width<=row.x+row.width&&actions.y+actions.height<=row.y+row.height&&b.x+b.width<=row.x+row.width;
 }).toBe(true);
 for(const name of ['検索','通知','閉じる']){
  const action=page.locator('#site-actions').getByRole('button',{name,exact:true});
  expect(await action.evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e;})).toBe(true);
  const before=Number(await action.getAttribute('data-clicks')||0);await action.click();await expect(action).toHaveAttribute('data-clicks',String(before+1));
 }
 await expect(page.locator('#cgww-return')).toHaveCount(1);
}

test('LEFT-RETURN-001 wordmark gap preserves native search notification and close hit targets at narrow widths',async({},info)=>{
 const f=await fixture(info);try{
  await toolbar(f.page);const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Keep unsent text');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  for(const width of [260,200,260]){
   await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
   await toolbar(f.page,width);await leftAndUsable(f.page);
   expect(await f.page.locator('#site-toolbar').evaluate(row=>[row.style.flexWrap,row.style.height,row.style.minHeight,row.style.rowGap])).toEqual(['','44px','','']);
   await f.page.locator('#cgww-return button').click();
   expect(await f.page.locator('#site-toolbar').evaluate(row=>['flex-wrap','height','min-height','row-gap'].map(key=>[row.style.getPropertyValue(key),row.style.getPropertyPriority(key)]))).toEqual([['',''],['44px',''],['',''],['','']]);
   expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Keep unsent text');
  }
  await f.page.setViewportSize({width:640,height:800});
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();await leftAndUsable(f.page);
  await f.page.screenshot({path:info.outputPath('left-wordmark-gap.png')});
 }finally{await f.close();}
});

test('LEFT-RETURN-002 missing wordmark uses the start of the header rather than its right-aligned end',async({},info)=>{
 const f=await fixture(info);try{
  await f.page.evaluate(()=>{document.querySelector('main > header').style.cssText='display:flex;justify-content:flex-end;gap:8px';});
  await split(f.page);await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  const back=f.page.locator('#cgww-return button'),header=f.page.locator('main > header');await expect(back).toBeVisible();
  await expect.poll(async()=>{const b=await back.boundingBox(),h=await header.boundingBox();return b.x-h.x;}).toBeLessThan(12);
  await expect(f.page.locator('#model-open')).toBeVisible();await f.page.locator('#model-open').click();
 }finally{await f.close();}
});
