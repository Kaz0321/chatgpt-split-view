import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('CONTENT-LAYOUT-001 CSS and viewport changes refresh native widths without replacing the draft editor',async({},info)=>{
 const f=await fixture(info);try{
  const frame=await split(f.page),column=frame.locator('.thread-body'),composer=frame.locator('#prompt-textarea');
  await composer.fill('Keep this draft through layout measurements');
  const editor=await composer.elementHandle();
  await expect(column).toHaveCSS('max-width','712px');
  await f.page.addStyleTag({content:'.thread-body{max-width:800px}@media(max-width:1000px){.thread-body{max-width:680px}}'});
  await expect(column).toHaveCSS('max-width','792px');
  await f.page.setViewportSize({width:900,height:900});
  await expect(column).toHaveCSS('max-width','672px');
  await f.page.setViewportSize({width:1440,height:1000});
  await expect(column).toHaveCSS('max-width','792px');
  expect(await editor.evaluate(node=>node.isConnected)).toBe(true);
  await expect(composer).toHaveText('Keep this draft through layout measurements');
 }finally{await f.close();}
});
