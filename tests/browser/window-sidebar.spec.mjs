import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('SIDEBAR-REGION-004 main sidebar choices follow real Chrome windows through resize, reload, split and tab moves',async({},info)=>{
 const f=await fixture(info);
 try{
  const worker=await f.worker(),wide=f.page;
  const extension=await worker.evaluate(()=>chrome.runtime.getURL('options.html'));
  const wideId=await worker.evaluate(async()=>(await chrome.windows.getLastFocused()).id);
  async function newPage(windowId,url){
    const event=f.context.waitForEvent('page');
    const result=await worker.evaluate(async({windowId,url})=>{
      if(windowId===null){
        const w=await chrome.windows.create({url,type:'normal',width:600,height:940});
        return {windowId:w.id,tabId:w.tabs[0].id};
      }
      const tab=await chrome.tabs.create({windowId,url});
      return {windowId,tabId:tab.id};
    },{windowId,url});
    const page=await event;
    await page.waitForURL(url);
    return {...result,page};
  }
  const narrow=await newPage(null,f.origin+'/');
  expect(narrow.windowId).not.toBe(wideId);
  const tallSetting=(await newPage(narrow.windowId,extension)).page.locator('#main-sidebar-mode');
  const popup=(await newPage(wideId,await worker.evaluate(()=>chrome.runtime.getURL('popup.html')))).page;
  await expect(popup.locator('#main-sidebar-mode')).toHaveCount(0);
  const fromPopup=f.context.waitForEvent('page');
  await popup.locator('#open-options').click();
  const wideOptions=await fromPopup;await wideOptions.waitForURL(extension);
  expect(await wideOptions.evaluate(async()=>(await chrome.tabs.getCurrent()).windowId)).toBe(wideId);
  const wideSetting=wideOptions.locator('#main-sidebar-mode');
  await expect(tallSetting).toBeVisible();
  await expect(tallSetting).toHaveValue('default');await expect(wideSetting).toHaveValue('default');
  const tall=narrow.page,sidebar=p=>p.locator('#app-shell-sidebar');
  await tall.setViewportSize({width:600,height:960});
  await wide.setViewportSize({width:1280,height:740});
  await tallSetting.selectOption('hide');await wideSetting.selectOption('show');
  await expect(tallSetting).toBeEnabled();await expect(wideSetting).toBeEnabled();
  await expect(sidebar(tall)).toBeHidden();await expect(sidebar(wide)).toBeVisible();
  await expect(tall.locator('body > main')).toHaveCSS('margin-left','0px');
  await tall.setViewportSize({width:1300,height:650});await wide.setViewportSize({width:610,height:950});
  await expect(sidebar(tall)).toBeHidden();await expect(sidebar(wide)).toBeVisible();
  await tall.reload();await wide.reload();
  await expect(tall.locator('#cgww-host')).toBeAttached();await expect(wide.locator('#cgww-host')).toBeAttached();
  await expect(sidebar(tall)).toBeHidden();await expect(sidebar(wide)).toBeVisible();
  // Simulate a shared native preference and a retained, collapsed history list.
  await wide.evaluate(()=>{
   const aside=document.querySelector('aside'),list=aside.querySelector('nav');
   aside.hidden=true;aside.style.width='56px';document.querySelector('main').style.marginLeft='56px';
   list.hidden=true;list.setAttribute('data-slate-sidebar-content','');list.setAttribute('data-sidebar-collapsed','');
   window.openCount=0;const button=document.createElement('button');button.dataset.testid='open-sidebar-button';
   button.onclick=()=>window.openCount++;document.querySelector('header').prepend(button);
  });
  await expect(wide.locator('aside nav')).toBeVisible();
  expect(await wide.evaluate(()=>window.openCount)).toBe(0);
  expect(await wide.evaluate(()=>document.querySelector('main').getBoundingClientRect().left>=document.querySelector('aside').getBoundingClientRect().right)).toBe(true);
  await wide.locator('aside').evaluate(e=>e.style.width='306px');
  await expect(wide.locator('body > main')).toHaveCSS('margin-left','306px');
  await tall.bringToFront();
  const frame=await split(tall);await expect(sidebar(tall)).toBeVisible();
  const opened=f.context.waitForEvent('page');
  await tall.getByRole('button',{name:'オプションを開く',exact:true}).click();
  const settings=await opened;await settings.waitForURL(extension);
  await expect(settings.locator('#main-sidebar-mode')).toHaveValue('hide');
  expect(await settings.evaluate(async()=>(await chrome.tabs.getCurrent()).windowId)).toBe(narrow.windowId);
  await settings.close();await tall.bringToFront();
  await frame.locator('#prompt-textarea').fill('keep this draft');
  await tall.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(sidebar(tall)).toBeHidden();await expect(frame.locator('#prompt-textarea')).toHaveText('keep this draft');
  const peer=await newPage(narrow.windowId,f.origin+'/c/fixture-a');
  await expect(peer.page.locator('#cgww-host')).toBeAttached();await expect(sidebar(peer.page)).toBeHidden();
  await worker.evaluate(({tabId,windowId})=>chrome.tabs.move(tabId,{windowId,index:-1}),{tabId:peer.tabId,windowId:wideId});
  await expect(sidebar(peer.page)).toHaveAttribute('data-cgww-main-sidebar','show');
  await expect(sidebar(peer.page)).toBeVisible();await expect(sidebar(tall)).toBeHidden();
  await wideSetting.selectOption('default');await expect(wide.locator('aside nav')).toBeHidden();
  await expect(sidebar(wide)).toHaveAttribute('hidden','');
  await expect(wide.locator('html')).not.toHaveAttribute('data-cgww-main-fixed','');
  await expect(sidebar(wide)).not.toHaveAttribute('data-cgww-main-sidebar',/.+/);
  await expect(sidebar(peer.page)).not.toHaveAttribute('data-cgww-main-sidebar',/.+/);
  await expect(wide.locator('body > main')).toHaveCSS('margin-left','56px');
  await tallSetting.selectOption('default');await expect(sidebar(tall)).toBeVisible();
  await expect(tall.locator('body > main')).toHaveCSS('margin-left','260px');
 }finally{await f.close();}
});
