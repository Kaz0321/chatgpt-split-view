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

test('SIDEBAR-REGION-002 unavailable official history has a visible exit and the substitute region can be hidden',async({},info)=>{
 const f=await fixture(info);try{
  await f.page.evaluate(()=>{
   document.querySelector('aside').remove();
   const opener=document.createElement('button');opener.textContent='Open sidebar';opener.dataset.testid='open-sidebar-button';
   window.openAttempts=0;opener.onclick=()=>window.openAttempts++;document.querySelector('header').prepend(opener);
  });
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Fallback draft');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  const dock=f.page.locator('#cgww-host .dock'),toggle=f.page.locator('#cgww-host .overlay-sidebar');
  await expect(dock).toBeVisible();await dock.getByRole('button',{name:'公式履歴を開く',exact:true}).click();
  await expect(dock).toBeVisible();
  await dock.getByRole('button',{name:'メイン画面に戻る',exact:true}).click();
  await expect(dock).toBeHidden();await expect(f.page.locator('#cgww-return button')).toBeVisible();
  await f.page.locator('#cgww-return button').click();await expect(dock).toBeVisible();
  await toggle.click();await expect(dock).toBeHidden();await expect.poll(async()=>(await f.page.locator('#cgww-host .board').boundingBox()).x).toBe(40);
  await toggle.click();await expect(dock).toBeVisible();
  expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Fallback draft');
 }finally{await f.close();}
});
