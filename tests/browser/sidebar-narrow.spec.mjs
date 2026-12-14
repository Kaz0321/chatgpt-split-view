import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('SIDEBAR-NARROW-001 visible retained content in a narrow window does not toggle the shared native preference',async({},info)=>{
 const f=await fixture(info);try{
  await f.page.setViewportSize({width:500,height:800});
  await f.page.evaluate(()=>{
   const aside=document.querySelector('aside'),content=document.createElement('div');
   content.setAttribute('data-slate-sidebar-content','');content.id='narrow-retained';content.hidden=true;
   content.append(...aside.childNodes);aside.append(content);
   const opener=document.createElement('button');opener.dataset.testid='open-sidebar-button';opener.textContent='Öffnen';
   window.narrowOpenCount=0;opener.onclick=()=>{window.narrowOpenCount++;content.hidden=false;};
   document.querySelector('header').prepend(opener);
  });
  await split(f.page);
  const content=f.page.locator('#narrow-retained');await expect(content).toBeVisible();
  expect((await content.boundingBox()).width).toBeGreaterThan(0);
  expect((await content.boundingBox()).width).toBeLessThan(175);
  expect(await f.page.evaluate(()=>window.narrowOpenCount)).toBe(0);
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(content).toBeHidden();
  // Leaving split clears the retained-content session guard. A subsequent
  // markerless layout must still be able to use the existing native fallback.
  await content.evaluate(e=>e.removeAttribute('data-slate-sidebar-content'));
  await f.page.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  await expect(content).toBeVisible();
  expect(await f.page.evaluate(()=>window.narrowOpenCount)).toBe(1);
 }finally{await f.close();}
});
