import {expect} from '@playwright/test';
import {test} from './harness.mjs';
import {fixture,split,saved} from './harness.mjs';

async function site(info,options={}) {
  const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',...options});
  return f;
}
async function openSplit(f) {
  const frame=await split(f.page);
  await expect(frame.locator('#route-title')).toHaveAttribute('data-chat-id','fixture001');
  return {pane:f.page.locator('#cgww-host .pane').first(),frame};
}
async function nativeRename(frame,name) {
  await frame.locator('#header-menu').click();
  await frame.locator('#native-rename').click();
  await frame.getByRole('textbox',{name:'チャットのタイトル',exact:true}).fill(name);
  await frame.getByRole('button',{name:'保存',exact:true}).click();
  await expect(frame.getByRole('dialog')).toHaveCount(0);
}
async function nativeBranch(frame) {
  await frame.locator('#message-menu-1').click();
  await frame.locator('#native-branch').click();
}
async function titleEdit(pane,name) {
  const input=pane.getByRole('textbox',{name:'ChatGPTの会話名',exact:true});
  await input.fill(name);await input.press('Tab');
  return input;
}
const renameCount=f=>f.siteState().events.filter(e=>e.type==='rename').length;
test('TITLE-SPLIT-004 current inline header rename persists without changing other chats or drafts',async({},info)=>{
 const f=await site(info,{contract:{rename:'inline',menu:'actions-ja'}});try{
  const {pane,frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Retain inline rename draft');
  await frame.locator('#header-menu').evaluate(el=>el.textContent='…');
  const input=await titleEdit(pane,'Inline renamed Alpha');
  await expect.poll(()=>f.siteState().chats.fixture001.title).toBe('Inline renamed Alpha');
  await expect(input).toHaveValue('Inline renamed Alpha');await expect(frame.locator('#prompt-textarea')).toHaveText('Retain inline rename draft');
  expect(f.siteState().chats.fixture002.title).toBe('Fixture Beta');expect(renameCount(f)).toBe(1);
  const verification=await f.context.newPage();await verification.goto(f.origin+'/c/fixture001');await expect(verification.locator('#route-title')).toHaveText('Inline renamed Alpha');await verification.close();
 }finally{await f.close();}
});
test('TITLE-SPLIT-005 folded titles center emoji sequences alongside vertical Japanese text',async({},info)=>{
 const f=await site(info);try{
  const {pane,frame}=await openSplit(f);
  const title='🟠調査👩🏽‍💻AI🇯🇵❤️1️⃣';
  await nativeRename(frame,title);
  await expect(pane.locator('.pane-title')).toHaveValue(title);
  await pane.getByRole('button',{name:'この列を折りたたむ',exact:true}).click();
  const spine=pane.locator('.pane-spine');
  await expect(spine).toHaveText(title);
  const emoji=spine.locator('.spine-emoji');
  await expect(emoji).toHaveText(['🟠','👩🏽‍💻','🇯🇵','❤️','1️⃣']);
  const offsets=await spine.evaluate(button=>{
   const box=button.getBoundingClientRect();
   return [...button.querySelectorAll('.spine-emoji')].map(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    const rect=range.getBoundingClientRect();
    return Math.abs(rect.x+rect.width/2-(box.x+box.width/2));
   });
  });
  expect(Math.max(...offsets)).toBeLessThanOrEqual(0.5);
  await spine.click();
  await expect(pane.locator('.pane-title')).toHaveValue(title);
 }finally{await f.close();}
});

const branchEvents=f=>f.siteState().events.filter(e=>e.type==='branch');

test('BRANCH-SPLIT-004 current keyed turns and pointer menus keep the source and select the exact turn',async({},info)=>{
 const f=await site(info,{contract:{messageLayout:'turn-key'}});try{
  const {frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Retain keyed source draft');
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  await nativeBranch(frame);
  await expect.poll(()=>branchEvents(f).length).toBe(1);
  const panes=f.page.locator('#cgww-host .pane');await expect(panes).toHaveCount(2);
  await expect(frame.locator('#route-title')).toHaveAttribute('data-chat-id','fixture001');
  await expect(panes.nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  expect(branchEvents(f)[0].messageIndex).toBe(1);
  expect(f.siteState().chats.branch0001.messages).toEqual(['Alpha question','Alpha answer']);
  await expect(frame.locator('#prompt-textarea')).toHaveText('Retain keyed source draft');
  expect(await editor.evaluate(e=>e.isConnected)).toBe(true);
 }finally{await f.close();}
});

test('MENU-IFRAME-001 native title menu is usable inside the same split document',async({},info)=>{
 const f=await site(info);try{
  const {frame}=await openSplit(f);await frame.locator('#header-menu').click();
  await expect(frame.locator('#native-menu')).toBeVisible();await expect(frame.locator('#native-menu')).toHaveAttribute('data-owner-chat','fixture001');
  await frame.locator('#native-rename').click();await frame.getByRole('button',{name:'キャンセル',exact:true}).click();
  expect(renameCount(f)).toBe(0);
 }finally{await f.close();}
});

for(const [number,menu] of [['001','aria'],['002','title'],['003','pointer'],['004','actions-ja'],['005','actions-en']]){
 test(`MENU-BASE-${number} no extension: ${menu} menu opens for the selected conversation`,async({},info)=>{
  const f=await site(info,{extension:false,contract:{menu}});try{
   await f.page.locator('#header-menu').click();
   await expect(f.page.locator('#native-menu')).toBeVisible();
   await expect(f.page.locator('#native-menu')).toHaveAttribute('data-owner-chat','fixture001');
   await f.page.keyboard.press('Escape');await expect(f.page.locator('#native-menu')).toHaveCount(0);
  }finally{await f.close();}
 });
 test(`MENU-SPLIT-${number} split ellipsis: ${menu} menu opens for the selected conversation`,async({},info)=>{
  const f=await site(info,{contract:{menu}});try{
   const {pane,frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Unsent menu draft');
   await pane.getByRole('button',{name:'ChatGPTの会話メニューを開く',exact:true}).click();
   await expect(frame.locator('#native-menu')).toBeVisible();
   await expect(frame.locator('#native-menu')).toHaveAttribute('data-owner-chat','fixture001');
   await frame.locator('#native-rename').click();
   await frame.getByRole('button',{name:'キャンセル',exact:true}).click();
   await expect(frame.locator('#prompt-textarea')).toHaveText('Unsent menu draft');
   expect(renameCount(f)).toBe(0);
  }finally{await f.close();}
 });
}

test('BRANCH-BASE-001 no extension: native branch persists selected-message lineage and destination',async({},info)=>{
 const f=await site(info,{extension:false});try{
  await nativeBranch(f.page);await expect(f.page.locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  const state=f.siteState();expect(branchEvents(f)).toHaveLength(1);expect(state.chats.branch0001.parentId).toBe('fixture001');
  expect(state.chats.branch0001.messages).toEqual(['Alpha question','Alpha answer']);
  expect(state.chats.fixture001.messages).toHaveLength(3);
 }finally{await f.close();}
});

test('BRANCH-SPLIT-001 native branch click opens the actual child beside the unchanged source',async({},info)=>{
 const f=await site(info);try{
  const {frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Keep source draft');
  const originalEditor=await frame.locator('#prompt-textarea').elementHandle();
  await frame.locator('#native-upload').setInputFiles({name:'branch-source.txt',mimeType:'text/plain',buffer:Buffer.from('source-only attachment')});
  await nativeBranch(frame);
  await expect.poll(()=>branchEvents(f).length,{message:'One native branch request must reach the site, not only create a source copy'}).toBe(1);
  const event=branchEvents(f)[0],panes=f.page.locator('#cgww-host .pane');await expect(panes).toHaveCount(2);
  await expect(panes.nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id',event.id);
  await expect(frame.locator('#route-title')).toHaveAttribute('data-chat-id','fixture001');
  await expect(frame.locator('#prompt-textarea')).toHaveText('Keep source draft');
  expect(await originalEditor.evaluate(node=>node.isConnected)).toBe(true);
  await expect(frame.locator('#native-file-name')).toHaveText('branch-source.txt');
  expect(f.siteState().chats[event.id].messages).toEqual(['Alpha question','Alpha answer']);
 }finally{await f.close();}
});

test('BRANCH-SPLIT-002 header branch invokes native action and adopts a different child ID',async({},info)=>{
 const f=await site(info);try{
  const {pane,frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Keep original draft');
  await pane.locator('.pane-branch').click();const child=f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe');
  await expect.poll(()=>branchEvents(f).length).toBe(1);
  expect(branchEvents(f)[0].messageIndex).toBe(1);
  await expect(child.locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  await expect(f.page.locator('#cgww-host .pane').nth(1).locator('.branch-notice')).toBeHidden();
  await expect(frame.locator('#prompt-textarea')).toHaveText('Keep original draft');
 }finally{await f.close();}
});

test('DOTS-BASE-001 no extension: Dots entry shows distinct dot identity and body',async({},info)=>{
 const f=await site(info,{extension:false});try{
  await f.page.locator('#dots-open').click();await expect(f.page.locator('#route-title')).toHaveAttribute('data-dot-id','dot001');
  await expect(f.page.locator('#dot-content')).toContainText('Dot-only content');
 }finally{await f.close();}
});

test('BRANCH-SPLIT-003 mismatched native ancestry must not confirm an unrelated branch',async({},info)=>{
 const f=await site(info,{contract:{branchEvidence:'wrong-parent'}});try{
  const {pane,frame}=await openSplit(f);await pane.locator('.pane-branch').click();
  const childPane=f.page.locator('#cgww-host .pane').nth(1),child=childPane.frameLocator('iframe');
  await expect(child.locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  await expect(childPane.locator('.pane-branch')).toBeDisabled();
  await expect(childPane.locator('.pane-title')).toHaveValue(/^分岐準備:/);
  await pane.locator('.pane-branch').click();await f.page.waitForTimeout(200);
  expect(branchEvents(f)).toHaveLength(1);await expect(f.page.locator('#cgww-host .pane')).toHaveCount(2);
  await expect(frame.locator('#route-title')).toHaveAttribute('data-chat-id','fixture001');
  expect(f.siteState().chats.branch0001.parentId).toBe('fixture001');
 }finally{await f.close();}
});

test('DOTS-SPLIT-001 Dots opens its own split tab and preserves the current chat',async({},info)=>{
 const f=await site(info);try{
  const {frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Keep chat while opening Dots');
  await f.page.locator('#dots-open').click();
  const panes=f.page.locator('#cgww-host .pane');await expect(panes).toHaveCount(2);
  await expect(panes.nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-dot-id','dot001');
  await expect(frame.locator('#prompt-textarea')).toHaveText('Keep chat while opening Dots');
  await f.page.locator('#dots-open').click();await expect(panes).toHaveCount(2);
 }finally{await f.close();}
});

for(const [number,kind]of [['001','anchor'],['002','spa']]){
 test(`PROJECT-BASE-${number} no extension: ${kind} project home has matching resources`,async({},info)=>{
  const f=await site(info,{extension:false});try{
   const prefix=kind==='spa'?'project-spa-':'project-';await f.page.locator('#'+prefix+'g-p-fixture01').click();
   await expect(f.page.locator('#route-title')).toHaveAttribute('data-project-id','g-p-fixture01');
   await expect(f.page.locator('#project-resources')).toHaveText('alpha-resource.txt');
   await f.page.locator('#'+prefix+'g-p-fixture02').click();
   await expect(f.page.locator('#route-title')).toHaveAttribute('data-project-id','g-p-fixture02');
   await expect(f.page.locator('#project-resources')).toHaveText('beta-resource.txt');
  }finally{await f.close();}
 });
 test(`PROJECT-SPLIT-${number} ${kind} project home opens correct content without hiding the source`,async({},info)=>{
  const f=await site(info);try{
   const {frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Project navigation draft');
   const prefix=kind==='spa'?'project-spa-':'project-';await f.page.locator('#'+prefix+'g-p-fixture01').click();
   const pane=f.page.locator('#cgww-host .pane').last(),project=pane.frameLocator('iframe');
   await expect(project.locator('#route-title')).toHaveAttribute('data-project-id','g-p-fixture01');
   await expect(project.locator('#project-resources')).toHaveText('alpha-resource.txt');
   await expect(pane).toBeVisible();await expect(project.locator('#project-resources')).toBeVisible();
   await expect(frame.locator('#prompt-textarea')).toHaveText('Project navigation draft');
   await f.page.locator('#'+prefix+'g-p-fixture02').click();const other=f.page.locator('#cgww-host .pane').last().frameLocator('iframe');
   await expect(other.locator('#route-title')).toHaveAttribute('data-project-id','g-p-fixture02');
   await expect(other.locator('#project-resources')).toHaveText('beta-resource.txt');
  }finally{await f.close();}
 });
}

test('PROJECT-SPLIT-003 project home returns after original-view toggle, fold and restore',async({},info)=>{
 const f=await site(info);try{
  await openSplit(f);await f.page.locator('#project-g-p-fixture01').click();
  const pane=f.page.locator('#cgww-host .pane').last(),project=pane.frameLocator('iframe');
  await expect(project.locator('#project-resources')).toHaveText('alpha-resource.txt');
  await pane.getByRole('button',{name:'この列を折りたたむ',exact:true}).click();await pane.getByRole('button',{name:'この列を復元',exact:true}).click();
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await f.page.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  await expect(project.locator('#project-resources')).toBeVisible();await expect(project.locator('#project-resources')).toHaveText('alpha-resource.txt');
 }finally{await f.close();}
});

test('PROJECT-SPLIT-004 repeated project-home entry reselects the resource instead of duplicating tabs',async({},info)=>{
 const f=await site(info);try{
  await openSplit(f);const panes=f.page.locator('#cgww-host .pane');
  for(let i=0;i<3;i++){
   await f.page.locator('#project-g-p-fixture01').click();
   await expect(panes.last().frameLocator('iframe').locator('#project-resources')).toHaveText('alpha-resource.txt');
   await expect(panes,{message:'Opening an existing project HOME is not a request for another new project chat'}).toHaveCount(2);
  }
 }finally{await f.close();}
});

test('PROJECT-SPLIT-005 project home and resources survive two full browser restarts',async({},info)=>{
 test.setTimeout(120000);const f=await site(info);try{
  await openSplit(f);await f.page.locator('#project-g-p-fixture01').click();
  await expect(f.page.locator('#cgww-host .pane').last().frameLocator('iframe').locator('#project-resources')).toHaveText('alpha-resource.txt');
  await saved(f.page);
  for(let i=0;i<2;i++){
   const page=await f.restart();const home=page.locator('#cgww-host .pane').last().frameLocator('iframe');
   await expect(home.locator('#route-title')).toHaveAttribute('data-project-id','g-p-fixture01');
   await expect(home.locator('#project-resources')).toBeVisible();await expect(home.locator('#project-resources')).toHaveText('alpha-resource.txt');
  }
 }finally{await f.close();}
});

for(const [number,rename]of [['001','group'],['002','plain-row']]){
 test(`TITLE-BASE-${number} no extension: ${rename} native rename persists to the correct chat`,async({},info)=>{
  const f=await site(info,{extension:false,contract:{rename}});try{
   await f.page.locator('#prompt-textarea').fill('Native rename draft');await nativeRename(f.page,'Renamed Alpha');
   expect(f.siteState().chats.fixture001.title).toBe('Renamed Alpha');expect(f.siteState().chats.fixture002.title).toBe('Fixture Beta');
   await expect(f.page.locator('#prompt-textarea')).toHaveText('Native rename draft');
   await f.page.reload();await expect(f.page.locator('#route-title')).toHaveText('Renamed Alpha');expect(renameCount(f)).toBe(1);
  }finally{await f.close();}
 });
 test(`TITLE-SPLIT-${number} ${rename} tab rename persists to native chat and preserves draft`,async({},info)=>{
  const f=await site(info,{contract:{rename}});try{
   const {pane,frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Split rename draft');
   const input=await titleEdit(pane,'Renamed Alpha');
   await expect.poll(()=>f.siteState().chats.fixture001.title,{message:'Site-side stored title must change, not just the extension input'}).toBe('Renamed Alpha');
   await expect(input).toHaveValue('Renamed Alpha');await expect(frame.locator('#route-title')).toHaveText('Renamed Alpha');
   await expect(frame.locator('#prompt-textarea')).toHaveText('Split rename draft');expect(f.siteState().chats.fixture002.title).toBe('Fixture Beta');expect(renameCount(f)).toBe(1);
   const verification=await f.context.newPage();await verification.goto(f.origin+'/c/fixture001');await expect(verification.locator('#route-title')).toHaveText('Renamed Alpha');await verification.close();
  }finally{await f.close();}
 });
}

test('TITLE-SPLIT-003 rejected site save does not become a successful local alias',async({},info)=>{
 const f=await site(info,{contract:{rejectRename:true}});try{
  const {pane,frame}=await openSplit(f);const input=await titleEdit(pane,'Rejected title');
  await expect.poll(()=>renameCount(f)).toBe(1);await expect(frame.getByRole('alert')).toContainText('保存できませんでした');
  // The current adapter explicitly allows 160 x 50ms for save acknowledgement.
  await expect(input).not.toHaveAttribute('aria-busy','true',{timeout:12000});await expect(input).toHaveValue('Fixture Alpha');
  expect(f.siteState().chats.fixture001.title).toBe('Fixture Alpha');expect(renameCount(f)).toBe(1);
 }finally{await f.close();}
});

test('TITLE-IFRAME-001 native plain-row rename works and propagates back to the split title',async({},info)=>{
 const f=await site(info,{contract:{rename:'plain-row'}});try{
  const {pane,frame}=await openSplit(f);await frame.locator('#prompt-textarea').fill('Keep native rename draft');
  await nativeRename(frame,'Native Renamed Alpha');
  expect(f.siteState().chats.fixture001.title).toBe('Native Renamed Alpha');
  await expect(pane.getByRole('textbox',{name:'ChatGPTの会話名',exact:true})).toHaveValue('Native Renamed Alpha');
  await expect(frame.locator('#prompt-textarea')).toHaveText('Keep native rename draft');expect(renameCount(f)).toBe(1);
 }finally{await f.close();}
});
