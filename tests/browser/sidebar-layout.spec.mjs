import {expect} from '@playwright/test';
import {test} from './harness.mjs';
import {fixture,split} from './harness.mjs';

test('SIDEBAR-FLEX-001 app-shell overflow wrapper remains tall and project home opens in split mode',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});
 try{
  // Current site structure: flex aside stretches an overflow wrapper, containing
  // a height:100% layout/paint container whose navigation is absolutely placed.
  await f.page.evaluate(()=>{
   const aside=document.querySelector('aside'),nav=aside.querySelector('nav');
   aside.classList.add('app-shell-left-panel');aside.style.display='flex';aside.style.padding='0';
   const wrapper=document.createElement('div');wrapper.id='native-overflow-wrapper';wrapper.style.cssText='width:260px;max-width:100%;overflow:hidden';
   const content=document.createElement('div');content.style.cssText='position:relative;height:100%;width:100%;contain:layout paint';
   nav.style.cssText='position:absolute;inset:0;overflow:auto';content.append(nav);wrapper.append(content);aside.append(wrapper);
  });
  const wrapper=f.page.locator('#native-overflow-wrapper');
  await expect.poll(()=>wrapper.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThan(500);
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Keep sidebar regression draft');
  await expect.poll(()=>wrapper.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThan(500);
  await f.page.locator('#project-g-p-fixture01').click();
  const project=f.page.frameLocator('#cgww-host iframe').last();await expect(project.locator('#project-resources')).toHaveText('alpha-resource.txt');
  await expect(frame.locator('#prompt-textarea')).toHaveText('Keep sidebar regression draft');
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect.poll(()=>wrapper.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThan(500);
  await f.page.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  await expect.poll(()=>wrapper.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThan(500);
 }finally{await f.close();}
});
