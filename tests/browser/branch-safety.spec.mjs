import fs from 'node:fs';
import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';

const events=f=>f.siteState().events.filter(e=>e.type==='branch');
async function source(f){
 const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('Independent source draft remains');
 await frame.locator('#native-upload').setInputFiles({name:'branch-original.txt',mimeType:'text/plain',buffer:Buffer.from('Independent original attachment bytes')});await saved(f.page);
 await f.page.locator('#cgww-host .pane').first().evaluate(root=>{const frame=root.querySelector('iframe'),doc=frame.contentDocument;window.qaBranchSource={frame,doc,editor:doc.querySelector('#prompt-textarea'),file:doc.querySelector('#native-upload').files[0]};});
 return frame;
}
async function snapshot(f,info,extra={}){
 const observed=await f.page.evaluate(async()=>{
  const x=window.qaBranchSource,doc=x.frame.contentDocument,editor=doc?.querySelector('#prompt-textarea'),file=doc?.querySelector('#native-upload')?.files[0],panes=Array.from(document.querySelector('#cgww-host').shadowRoot.querySelectorAll('.pane'));
  return{sourceUrl:x.frame.contentWindow.location.href,sameDocument:doc===x.doc,sameEditor:editor===x.editor,sourceDraft:editor?.textContent,sameFile:file===x.file,file:file?{name:file.name,text:await file.text()}:null,panes:panes.map(p=>({url:p.querySelector('iframe')?.contentWindow.location.href,visible:!p.hidden,title:p.querySelector('.pane-title')?.value}))};
 });
 const result={...observed,...extra,branchEvents:events(f),site:f.siteState()};fs.writeFileSync(info.outputPath('observation-'+(extra.phase||'final')+'.json'),JSON.stringify(result,null,2));return result;
}
function preserved(f,value){expect(value.sourceUrl).toBe(f.origin+'/c/fixture001');expect(value.sameEditor).toBe(true);expect(value.sourceDraft).toBe('Independent source draft remains');expect(value.sameFile).toBe(true);expect(value.file.text).toBe('Independent original attachment bytes');}

async function existingPreparation(frame){
 // Simulate an older/incomplete native menu association. It intentionally creates
 // a retained preparation without executing the branch, for compatibility tests.
 await frame.locator('#message-menu-1').click();
 await frame.locator('#native-menu').evaluate(menu=>menu.removeAttribute('aria-labelledby'));
 await frame.locator('#native-branch').click();
}

test('BRANCH-SPLIT-005 source action safely guides to an existing preparation before a deliberate native branch',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  const frame=await source(f);await existingPreparation(frame);await f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#prompt-textarea').waitFor();
  await frame.locator('#message-menu-1').click();await frame.locator('#native-branch').click();await f.page.waitForTimeout(300);
  const held=await snapshot(f,info,{phase:'manual-boundary'});preserved(f,held);expect(events(f)).toHaveLength(0);expect(held.panes).toHaveLength(2);
  await expect(f.page.locator('#cgww-host').getByText(/入力・添付を守るため自動操作は行いません/)).toBeVisible();
  const prep=f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe');await prep.locator('#message-menu-1').click();await prep.locator('#native-branch').click();await expect.poll(()=>events(f).length).toBe(1);
  const value=await snapshot(f,info);preserved(f,value);expect(value.panes).toHaveLength(2);await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');expect(events(f)[0].messageIndex).toBe(1);expect(f.siteState().chats.branch0001.messages).toEqual(['Alpha question','Alpha answer']);
 }finally{await f.close();}
});

test('BRANCH-SPLIT-006 uncertain message menu preserves the source and guides native branching into preparation',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  const frame=await source(f);await frame.locator('#message-menu-1').click();
  // Alternate native-menu accessibility shape, retaining the actually clicked
  // message control and its expanded state. No extension state is injected.
  await frame.locator('#native-menu').evaluate(menu=>{menu.removeAttribute('aria-labelledby');menu.setAttribute('aria-label','Message actions');document.querySelector('#message-menu-1').setAttribute('aria-expanded','true');});
  await frame.locator('#native-branch').click();await f.page.waitForTimeout(300);
  const held=await snapshot(f,info,{phase:'manual-boundary'});preserved(f,held);expect(events(f)).toHaveLength(0);expect(held.panes).toHaveLength(2);
  await expect(f.page.locator('#cgww-host').getByText(/分岐するメッセージを特定できませんでした/)).toBeVisible();
  const prep=f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe');await prep.locator('#message-menu-1').click();await prep.locator('#native-branch').click();await expect.poll(()=>events(f).length).toBe(1);
  const value=await snapshot(f,info);preserved(f,value);expect(value.panes).toHaveLength(2);await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');expect(events(f)[0].messageIndex).toBe(1);expect(f.siteState().chats.branch0001.messages).toEqual(['Alpha question','Alpha answer']);
 }finally{await f.close();}
});

test('BRANCH-SPLIT-007 existing preparation text and attachment are not overwritten by a source action',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  const frame=await source(f);await existingPreparation(frame);const prep=f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe');
  await prep.locator('#prompt-textarea').fill('Do not discard preparation draft');await prep.locator('#native-upload').setInputFiles({name:'preparation.txt',mimeType:'text/plain',buffer:Buffer.from('Preparation-only bytes')});
  await prep.locator('#native-upload').evaluate(input=>{window.qaPreparation={doc:document,editor:document.querySelector('#prompt-textarea'),file:input.files[0]};});
  await frame.locator('#message-menu-1').click();await frame.locator('#native-branch').click();await f.page.waitForTimeout(300);
  const preparation=await prep.locator('#native-upload').evaluate(async input=>({sameDocument:window.qaPreparation.doc===document,sameEditor:window.qaPreparation.editor===document.querySelector('#prompt-textarea'),draft:document.querySelector('#prompt-textarea').textContent,sameFile:window.qaPreparation.file===input.files[0],bytes:await input.files[0]?.text()}));
  const value=await snapshot(f,info,{preparation});preserved(f,value);expect(events(f)).toHaveLength(0);expect(value.panes).toHaveLength(2);expect(preparation).toEqual({sameDocument:true,sameEditor:true,draft:'Do not discard preparation draft',sameFile:true,bytes:'Preparation-only bytes'});
 }finally{await f.close();}
});

test('BRANCH-SPLIT-008 dismissing the extra-pane warning prevents native branch and preserves the source',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  const frame=await source(f);for(let n=1;n<8;n++){await f.page.locator('#cgww-host .overlay-add').click();await f.page.locator('#cgww-host .pane').nth(n).frameLocator('iframe').locator('#prompt-textarea').waitFor();}
  let dialogMessage=null;f.page.once('dialog',async dialog=>{dialogMessage=dialog.message();await dialog.dismiss();});
  await frame.locator('#message-menu-1').click();await frame.locator('#native-branch').click();await expect.poll(()=>dialogMessage).not.toBe(null);await f.page.waitForTimeout(500);
  const value=await snapshot(f,info,{dialogMessage});preserved(f,value);expect(value.panes).toHaveLength(8);expect(events(f)).toHaveLength(0);
 }finally{await f.close();}
});
