import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('SIDEBAR-REGION-001 hiding the left display region preserves native open state, drafts and a usable way back',async({},info)=>{
 const f=await fixture(info);try{
  await f.page.evaluate(()=>{
   const aside=document.querySelector('aside');aside.dataset.appShellSidebarOpen='true';
   const close=document.createElement('button');close.textContent='Close sidebar';close.setAttribute('aria-label','Close sidebar');
   window.nativeCloseCount=0;close.onclick=()=>{window.nativeCloseCount++;aside.dataset.appShellSidebarOpen='false';};aside.prepend(close);
  });
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Keep region-toggle draft');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  const toggle=f.page.locator('#cgww-host .overlay-sidebar'),aside=f.page.locator('aside').first(),board=f.page.locator('#cgww-host .board');
  await toggle.click();
  await expect(aside).toBeHidden();await expect(toggle).toHaveAttribute('aria-pressed','false');
  await expect.poll(async()=>(await board.boundingBox()).x).toBe(40);
  await expect(f.page.locator('#cgww-host .sidebar-resize')).toBeHidden();
  await expect(aside).toHaveAttribute('data-app-shell-sidebar-open','true');
  expect(await aside.locator('#search-open').evaluate(e=>{e.focus();return document.activeElement===e;})).toBe(false);
  expect(await f.page.evaluate(()=>window.nativeCloseCount)).toBe(0);
  await f.page.getByRole('button',{name:'タブ管理',exact:true}).click();
  const menu=f.page.getByRole('dialog',{name:'タブ管理',exact:true});await expect(menu).toBeVisible();
  expect((await menu.boundingBox()).width).toBeGreaterThanOrEqual(180);
  await menu.getByRole('button',{name:'メニューを閉じる',exact:true}).click();
  await toggle.click();await expect(aside).toBeVisible();await expect(toggle).toHaveAttribute('aria-pressed','true');
  await expect.poll(async()=>(await board.boundingBox()).x).toBeGreaterThan(200);
  await toggle.click();await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(aside).toBeVisible();await expect(aside.getByRole('button',{name:'Close sidebar',exact:true})).toBeEnabled();
  await f.page.locator('#cgww-return button').click();await expect(aside).toBeHidden();await toggle.click();
  expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Keep region-toggle draft');
  expect(await f.page.evaluate(()=>window.nativeCloseCount)).toBe(0);
 }finally{await f.close();}
});

test('SIDEBAR-REGION-002 missing native sidebar never creates a substitute and native content returns unchanged',async({},info)=>{
 const f=await fixture(info);try{
  await f.page.evaluate(()=>{window.nativeSidebar=document.querySelector('aside');window.nativeSidebar.remove();});
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Preserve native-only draft');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  const toggle=f.page.locator('#cgww-host .overlay-sidebar');
  await expect(f.page.locator('#cgww-host .dock')).toHaveCount(0);
  await expect(f.page.getByRole('button',{name:'公式履歴を開く',exact:true})).toHaveCount(0);
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(f.page.locator('#cgww-return button')).toBeVisible();await f.page.locator('#cgww-return button').click();
  await toggle.click();await expect.poll(async()=>(await f.page.locator('#cgww-host .board').boundingBox()).x).toBe(40);
  await toggle.click();await expect(f.page.locator('#cgww-host .dock')).toHaveCount(0);
  await f.page.evaluate(()=>document.body.prepend(window.nativeSidebar));
  await expect(f.page.locator('#app-shell-sidebar')).toBeVisible();
  expect(await f.page.locator('#app-shell-sidebar').evaluate(e=>e===window.nativeSidebar)).toBe(true);
  await expect(f.page.locator('#app-shell-sidebar a').first()).toBeVisible();
  expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Preserve native-only draft');
 }finally{await f.close();}
});


test('SIDEBAR-REGION-003 disabling the extension in Chrome restores a hidden native sidebar without reloading drafts',async({},info)=>{
 const f=await fixture(info);try{
  await f.page.locator('#prompt-textarea').fill('Keep native draft');
  const nativeEditor=await f.page.locator('#prompt-textarea').elementHandle();
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Keep split draft');
  const splitEditor=await frame.locator('#prompt-textarea').elementHandle();
  await f.page.locator('#cgww-host .overlay-sidebar').click();
  await expect(f.page.locator('aside').first()).toBeHidden();
  const id=await (await f.worker()).evaluate(()=>chrome.runtime.id);
  const manager=await f.context.newPage();await manager.goto('chrome://extensions/');
  const toggle=manager.locator(`extensions-item[id="${id}"]`).locator('#enableToggle');
  await expect(toggle).toBeVisible();await toggle.click();
  await expect(toggle).not.toHaveAttribute('checked','');
  await f.page.bringToFront();
  await expect(f.page.locator('aside').first()).toBeVisible();
  await expect(f.page.locator('#cgww-master-pin')).toHaveCount(0);
  await expect(f.page.locator('#cgww-return')).toHaveCount(0);
  expect(await nativeEditor.evaluate(e=>e.isConnected)).toBe(true);
  await expect(f.page.locator('#prompt-textarea')).toHaveText('Keep native draft');
  expect(await splitEditor.evaluate(e=>e.isConnected&&e.textContent==='Keep split draft')).toBe(true);
  await f.page.setViewportSize({width:1000,height:800});
  await f.page.locator('#search-open').click();await expect(f.page.getByRole('dialog')).toBeVisible();
  await expect(f.page.locator('#cgww-return')).toHaveCount(0);
  await expect(f.page.locator('#cgww-host')).toBeHidden();
 }finally{await f.close();}
});
