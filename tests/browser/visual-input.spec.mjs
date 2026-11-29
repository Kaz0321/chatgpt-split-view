import {expect} from '@playwright/test';
import {test} from './harness.mjs';import {fixture,split,saved} from './harness.mjs';
for(const [language,width] of [['ja',1280],['en',800]])test(`VISUAL-${language}-${width} header geometry, native actions and keyboard cancellation remain usable`,async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{menu:'actions-'+language,rename:'inline'}});try{
  await f.page.setViewportSize({width,height:900});const frame=await split(f.page),pane=f.page.locator('#cgww-host .pane').first();
  await frame.locator('#prompt-textarea').fill('SV QA preserved '+language);await saved(f.page);
  const menuButton=pane.getByRole('button',{name:'ChatGPTの会話メニューを開く',exact:true});await menuButton.scrollIntoViewIfNeeded();
  const box=await menuButton.boundingBox();expect(box.width).toBeGreaterThanOrEqual(20);expect(box.height).toBeGreaterThanOrEqual(20);
  await menuButton.click();await expect(frame.locator('#native-menu')).toBeVisible();await frame.locator('#native-rename').click();
  await expect(frame.getByRole('textbox',{name:'チャットのタイトル',exact:true})).toBeFocused();await frame.getByRole('textbox',{name:'チャットのタイトル',exact:true}).press('Escape');
  await expect(frame.locator('#prompt-textarea')).toHaveText('SV QA preserved '+language);
  expect(f.siteState().events.filter(e=>e.type==='rename'||e.type==='send')).toEqual([]);
  await frame.locator('#prompt-textarea').click();await frame.locator('#prompt-textarea').press('Tab');await expect(frame.locator('#native-send')).toBeFocused();await frame.locator('#native-send').press('Shift+Tab');await expect(frame.locator('#prompt-textarea')).toBeFocused();
  // A pane may intentionally be wider than the viewport. Compare the fixed
  // control rail, not an element screenshot that includes the clipping sidebar.
  await expect(f.page.locator('#cgww-host .overlay')).toHaveScreenshot(`rail-${language}-${width}.png`,{animations:'disabled',maxDiffPixelRatio:0.005});
 }finally{await f.close();}
});
