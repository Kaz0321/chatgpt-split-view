import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';
for(const language of ['ja','en','de','fr','ko','ar'])test(`SIDEBAR-CONTENT-${language} split reveals retained native content without changing original collapsed state`,async({},info)=>{
 const f=await fixture(info);try{
  await f.page.evaluate(language=>{
   document.documentElement.lang=language;
   document.documentElement.dir=language==='ar'?'rtl':'ltr';
   const aside=document.querySelector('aside'),nav=aside.querySelector('nav');
   nav.querySelector('a').textContent=({ja:'履歴',en:'History',de:'Verlauf',fr:'Historique',ko:'기록',ar:'السجل'})[language];
   aside.classList.add('app-shell-left-panel');aside.style.cssText='position:fixed;left:0;top:0;width:56px;height:100vh;padding:0;overflow:hidden';
   const shell=document.createElement('div');shell.id='native-content-shell';
   shell.style.cssText='display:flex;margin-left:56px;padding-left:12px;width:316px;height:100%;transform:translateX(-24px);overflow:hidden';
   const content=document.createElement('div');content.id='native-retained-content';content.setAttribute('data-slate-sidebar-content','');
   content.setAttribute('data-sidebar-collapsed','');content.hidden=true;
   content.style.cssText='display:none;visibility:hidden;opacity:0;transform:translateX(-100%);clip-path:inset(0 100% 0 0);content-visibility:hidden;width:260px;height:100%';
   content.append(nav);shell.append(content);aside.replaceChildren(shell);
   // A native opener can update a setting shared with other windows. Split
   // must render retained content without invoking that preference change.
   const opener=document.createElement('button');opener.dataset.testid='open-sidebar-button';
   opener.textContent=({ja:'開く',en:'Open',de:'Öffnen',fr:'Ouvrir',ko:'열기',ar:'فتح'})[language];
   window.sidebarOpenClicks=0;opener.onclick=()=>{window.sidebarOpenClicks++;content.hidden=false;};
   document.querySelector('header').prepend(opener);
  },language);
  const content=f.page.locator('#native-retained-content');await expect(content).toBeHidden();
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Preserve split editor');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  await expect(content).toBeVisible();
  expect(await f.page.evaluate(()=>window.sidebarOpenClicks)).toBe(0);
  const geometry=await content.evaluate(e=>{
   const r=e.getBoundingClientRect(),css=getComputedStyle(e),host=document.querySelector('#cgww-host').shadowRoot;
   const rail=host.querySelector('.overlay').getBoundingClientRect(),board=host.querySelector('.board').getBoundingClientRect();
   const link=e.querySelector('a'),lr=link.getBoundingClientRect(),hit=document.elementFromPoint(lr.left+5,lr.top+5);
   return {left:r.left,right:r.right,railRight:rail.right,boardLeft:board.left,opacity:css.opacity,hit:hit===link||link.contains(hit)};
  });
  expect(geometry.left).toBe(40);expect(geometry.left).toBe(geometry.railRight);
  expect(geometry.right).toBe(geometry.boardLeft);expect(geometry.opacity).toBe('1');expect(geometry.hit).toBe(true);
  await f.page.screenshot({path:info.outputPath('split.png')});
  await f.page.locator('#cgww-host .overlay-sidebar').click();await expect(content).toBeHidden();
  await f.page.locator('#cgww-host .overlay-sidebar').click();await expect(content).toBeVisible();
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(content).toBeHidden();expect(await content.getAttribute('hidden')).not.toBeNull();
  expect(await content.getAttribute('data-sidebar-collapsed')).toBe('');
  await expect(f.page.locator('#cgww-master-pin')).toHaveCount(0);
  await expect(f.page.locator('[data-cgww-sidebar-shell]')).toHaveCount(0);
  const shell=f.page.locator('#native-content-shell');
  await expect(shell).toHaveCSS('margin-left','56px');await expect(shell).toHaveCSS('padding-left','12px');
  await expect(shell).toHaveCSS('transform','matrix(1, 0, 0, 1, -24, 0)');
  await f.page.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  await expect(content).toBeVisible();expect(await editor.evaluate(e=>e.isConnected)).toBe(true);
  await expect(frame.locator('#prompt-textarea')).toHaveText('Preserve split editor');
 }finally{await f.close();}
});
