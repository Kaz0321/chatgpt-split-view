import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

// A site-owned sub UI can reuse the same close labels/test IDs as history.
// No extension state or fake click dispatch is used to open/close the dialog.
for(const [id,control] of [['001','label'],['002','testid'],['003','role-button']]){
 test(`SUBUI-RETURN-${id} native ${control} close remains usable and restores the same split draft`,async({},info)=>{
  const f=await fixture(info);try{
   const p=f.page,frame=await split(p);await frame.locator('#prompt-textarea').fill('Preserve the draft while a native sub UI is open');
   const editor=await frame.locator('#prompt-textarea').elementHandle();
   await p.evaluate(control=>{
    const section=document.createElement('section'),sectionHeader=document.createElement('header'),sectionClose=document.createElement('button');
    sectionClose.id='section-close';sectionClose.setAttribute('aria-label','Close sidebar');sectionClose.textContent='Close section';sectionHeader.append(sectionClose);section.append(sectionHeader);document.body.append(section);
    const nav=document.querySelector('nav'),open=document.createElement('button');open.id='native-sub-ui-open';open.textContent='Open native sub UI';
    open.onclick=()=>{
     const modal=document.createElement('section');modal.id='native-sub-ui';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Native sub UI');modal.style.cssText='position:fixed;inset:10% 20%;z-index:100;background:white;padding:20px;border:2px solid #444';
     const close=document.createElement(control==='role-button'?'div':'button');close.id='native-sub-ui-close';close.textContent='Close native sub UI';
     if(control==='testid')close.dataset.testid='close-sidebar-button';else close.setAttribute('aria-label','Close sidebar');
     if(control==='role-button'){close.setAttribute('role','button');close.tabIndex=0;close.onkeydown=e=>{if(e.key==='Enter')modal.remove()};}
     close.onclick=()=>modal.remove();const modalHeader=document.createElement('header');modalHeader.append(close);modal.append(modalHeader);document.body.append(modal);close.focus();
     // Ordinary sidebar rendering while a native dialog is open must not
     // re-lock a different UI's close control.
     nav.classList.toggle('site-sub-ui-open');
    };nav.prepend(open);
   },control);
   await expect(p.locator('#section-close')).toBeEnabled();
   for(let repeat=0;repeat<2;repeat++){
    await p.locator('#native-sub-ui-open').click();
    await expect(p.getByRole('dialog',{name:'Native sub UI',exact:true})).toBeVisible();
    const close=p.locator('#native-sub-ui-close');await expect(close).toBeEnabled();
    if(control==='role-button'){await close.focus();await p.keyboard.press('Enter');}else await close.click();
    await expect(p.getByRole('dialog',{name:'Native sub UI',exact:true})).toHaveCount(0);
    await expect(p.locator('#cgww-host .board')).toBeVisible();
    expect(await editor.evaluate(e=>e.isConnected)).toBe(true);await expect(frame.locator('#prompt-textarea')).toHaveText('Preserve the draft while a native sub UI is open');
   }
  }finally{await f.close();}
 });
}
