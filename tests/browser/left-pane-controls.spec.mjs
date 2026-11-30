import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('LEFT-CONTROLS-001 logo-adjacent split return keeps rail order and documents across repeated toggles',async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});try{
  await f.page.evaluate(()=>{
   const row=document.createElement('div');row.id='fixture-logo-row';row.style.cssText='display:flex;align-items:center;height:44px;gap:8px';
   const logo=document.createElement('a');logo.href='/';logo.setAttribute('aria-label','ChatGPT');logo.textContent='ChatGPT';logo.id='fixture-logo';logo.style.cssText='display:inline-flex;width:70px;height:32px;align-items:center;margin:0';row.append(logo);document.querySelector('aside').prepend(row);
  });
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Keep the same left-pane input');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  const positions=()=>f.page.locator('#cgww-host .overlay > button').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().height>0).map(n=>({name:n.className,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})));
  const original=await positions();
  for(let n=0;n<3;n++){
   await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
   const back=f.page.locator('#cgww-return button');await expect(back).toHaveText('分割');
   expect(await f.page.locator('#cgww-return').evaluate(e=>e.previousElementSibling?.id)).toBe('fixture-logo');
   const logo=await f.page.locator('#fixture-logo').boundingBox(),button=await back.boundingBox();
   expect(Math.abs(button.y-logo.y)).toBeLessThan(10);expect(button.x).toBeGreaterThanOrEqual(logo.x+logo.width);expect(button.x-logo.x-logo.width).toBeLessThan(18);
   if(n===0)await f.page.screenshot({path:info.outputPath('main-logo-return.png')});
   await back.click();expect(await positions()).toEqual(original);expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Keep the same left-pane input');
  }
 }finally{await f.close();}
});

test('LEFT-CONTROLS-002 first-pane icon tooltip is outside scroll clips and supports keyboard focus',async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});try{
  await split(f.page);const icon=f.page.locator('#cgww-host .pane').first().locator('.pane-branch');
  await icon.hover();const tip=f.page.locator('#cgww-host .control-tooltip');await expect(tip).toBeVisible();await expect(tip).toHaveText('最後の完了した回答から新しいチャットに分岐');
  expect(await tip.evaluate(e=>e.parentNode.host?.id)).toBe('cgww-host');
  const b=await tip.boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.y).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(f.page.viewportSize().width);
  await f.page.screenshot({path:info.outputPath('pane-icon-tooltip.png')});
  await f.page.mouse.move(800,500);await expect(tip).toBeHidden();await icon.focus();await expect(tip).toBeVisible();await f.page.keyboard.press('Escape');await expect(tip).toBeHidden();
 }finally{await f.close();}
});
