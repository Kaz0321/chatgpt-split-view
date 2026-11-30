import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';

const branchEvents=f=>f.siteState().events.filter(event=>event.type==='branch');
async function setup(f){
 const frame=await split(f.page);
 await frame.locator('#prompt-textarea').fill('Keep source input');
 await frame.locator('#native-upload').setInputFiles({name:'source.txt',mimeType:'text/plain',buffer:Buffer.from('Keep original attachment')});
 await saved(f.page);
 const editor=await frame.locator('#prompt-textarea').elementHandle();
 await frame.locator('#native-upload').evaluate(input=>{window.originalAttachment=input.files[0];});
 return{frame,editor,pane:f.page.locator('#cgww-host .pane').first()};
}
async function preserved(frame,editor){
 await expect(frame.locator('#route-title')).toHaveAttribute('data-chat-id','fixture001');
 await expect(frame.locator('#prompt-textarea')).toHaveText('Keep source input');
 expect(await editor.evaluate(node=>node.isConnected)).toBe(true);
 expect(await frame.locator('#native-upload').evaluate(async input=>({same:input.files[0]===window.originalAttachment,bytes:await input.files[0].text()}))).toEqual({same:true,bytes:'Keep original attachment'});
}

for(const [id,messageLayout,branchMenu]of[['001','article','direct'],['002','turn-key','submenu']]){
 test(`BRANCH-HEADER-${id} one header action branches the last complete answer without manual steps (${messageLayout})`,async({},info)=>{
  const messages=['First question','First answer','Second question','Latest complete answer','Unanswered follow-up'];
  const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout,branchMenu,sourceMessages:messages}});try{
   const {frame,editor,pane}=await setup(f);
   await pane.locator('.pane-branch').click();
   await expect.poll(()=>branchEvents(f).length).toBe(1);
   expect(branchEvents(f)[0].messageIndex).toBe(3);
   expect(f.siteState().chats.branch0001).toMatchObject({parentId:'fixture001',messages:messages.slice(0,4)});
   const child=f.page.locator('#cgww-host .pane').nth(1);
   await expect(child.frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
   await expect(child.locator('.branch-notice')).toBeHidden();
   await expect(child.locator('.pane-branch')).toHaveText('分岐');
   await expect(f.page.locator('#cgww-host').getByText(/分岐未作成|まだ分岐は作成していません|引き継げませんでした/)).toHaveCount(0);
   await preserved(frame,editor);
  }finally{await f.close();}
 });
}

test('BRANCH-HEADER-003 repeated header clicks during the server response submit only once',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{branchDelayMs:1500}});try{
  const {frame,editor,pane}=await setup(f);await pane.locator('.pane-branch').click();
  await expect.poll(()=>branchEvents(f).length).toBe(1);
  for(let i=0;i<3;i++)await pane.locator('.pane-branch').click();
  await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  expect(branchEvents(f)).toHaveLength(1);await expect(f.page.locator('#cgww-host .pane')).toHaveCount(2);await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-004 a streaming latest answer is not replaced by an earlier completed answer',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key',sourceMessages:['Q1','A1','Q2','Streaming answer'],streamingIndex:3}});try{
  const {frame,editor,pane}=await setup(f);await pane.locator('.pane-branch').click();
  await expect(f.page.locator('#cgww-host').getByText('分岐できる完了済みの回答が見つかりません。',{exact:true})).toBeVisible();
  await expect(f.page.locator('#cgww-host .pane')).toHaveCount(1);expect(branchEvents(f)).toHaveLength(0);await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-005 a different conversation root cannot supply the header target',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key'}});try{
  const {frame,editor,pane}=await setup(f);await frame.locator('#transcript').evaluate(node=>node.setAttribute('data-chatgpt-conversation-selection-target','fixture002'));
  await pane.locator('.pane-branch').click();await expect(f.page.locator('#cgww-host .pane')).toHaveCount(1);expect(branchEvents(f)).toHaveLength(0);await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-006 duplicate turn identity stops before creating another pane',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key'}});try{
  const {frame,editor,pane}=await setup(f);await frame.locator('[data-turn-key="turn-1"]').evaluate(node=>node.after(node.cloneNode(true)));
  await pane.locator('.pane-branch').click();await expect(f.page.locator('#cgww-host .pane')).toHaveCount(1);expect(branchEvents(f)).toHaveLength(0);await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-007 preparation navigation before the native action prevents submission',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{branchMenuNavigation:true}});try{
  const {frame,editor,pane}=await setup(f);await pane.locator('.pane-branch').click();
  await expect(f.page.locator('#cgww-host .branch-notice').filter({hasText:'分岐メニューを開けませんでした。'})).toBeVisible();
  expect(branchEvents(f)).toHaveLength(0);await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-008 native nested message action preserves its selected earlier turn',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key',branchMenu:'submenu',sourceMessages:['Q1','A1','Q2','A2']}});try{
  const {frame,editor}=await setup(f);await frame.locator('#message-menu-1').click();await frame.locator('#native-branch-parent').click();await frame.locator('#native-branch').click();
  await expect.poll(()=>branchEvents(f).length).toBe(1);expect(branchEvents(f)[0].messageIndex).toBe(1);
  expect(f.siteState().chats.branch0001.messages).toEqual(['Q1','A1']);
  await expect(f.page.locator('#cgww-host .pane').nth(1).locator('.branch-notice')).toBeHidden();await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-009 a canceled opening operation cannot unlock its replacement',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});let release;
 try{
  const {frame,editor,pane}=await setup(f);const gate=new Promise(resolve=>{release=resolve;});
  await f.context.route(f.origin+'/c/fixture001',async route=>{await gate;await route.continue();});
  await f.page.evaluate(()=>{
   const root=document.querySelector('#cgww-host').shadowRoot,source=root.querySelector('.pane .pane-branch');
   source.click();root.querySelectorAll('.pane')[1].querySelector('.pane-close').click();source.click();
  });
  await f.page.waitForTimeout(250); // Let the first operation reject after replacement is active.
  await pane.locator('.pane-branch').click();await pane.locator('.pane-branch').click();
  await expect(f.page.locator('#cgww-host .pane')).toHaveCount(2);
  release();await expect.poll(()=>branchEvents(f).length).toBe(1);
  await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  expect(branchEvents(f)).toHaveLength(1);await preserved(frame,editor);
 }finally{release?.();await f.close();}
});

test('BRANCH-HEADER-010 closing a submitted branch does not cancel or resend it',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{branchDelayMs:1500}});try{
  const {frame,editor,pane}=await setup(f);await pane.locator('.pane-branch').click();await expect.poll(()=>branchEvents(f).length).toBe(1);
  await f.page.locator('#cgww-host .pane').nth(1).locator('.pane-close').click();
  await pane.locator('.pane-branch').click();await pane.locator('.pane-branch').click();
  await f.page.waitForTimeout(1800);expect(branchEvents(f)).toHaveLength(1);await expect(f.page.locator('#cgww-host .pane')).toHaveCount(1);
  await f.page.getByRole('button',{name:'タブ管理',exact:true}).click();
  await f.page.getByRole('button',{name:'閉じた列を元に戻す',exact:true}).click();
  await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  await expect(f.page.locator('#cgww-host .pane').nth(1).locator('.pane-branch')).toHaveText('分岐');
  await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-011 unknown message authors are not guessed to be assistant answers',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key'}});try{
  const {frame,editor,pane}=await setup(f);await frame.locator('[data-message-author-role]').evaluateAll(nodes=>nodes.forEach(node=>node.removeAttribute('data-message-author-role')));
  await pane.locator('.pane-branch').click();await expect(f.page.locator('#cgww-host .pane')).toHaveCount(1);expect(branchEvents(f)).toHaveLength(0);await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-012 asynchronously populated native menus still submit exactly once',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key',branchMenu:'submenu',branchMenuDelayMs:300}});try{
  const {frame,editor,pane}=await setup(f);await pane.locator('.pane-branch').click();
  await expect.poll(()=>branchEvents(f).length).toBe(1);
  await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  await expect(f.page.locator('#cgww-host .pane').nth(1).locator('.pane-branch')).toHaveText('分岐');
  await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-013 an existing preparation keeps its own input and attachment',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  const {frame,editor,pane}=await setup(f);
  await frame.locator('#message-menu-1').click();await frame.locator('#native-menu').evaluate(menu=>menu.removeAttribute('aria-labelledby'));await frame.locator('#native-branch').click();
  const old=f.page.locator('#cgww-host .pane').nth(1);
  const preparation=old.frameLocator('iframe');await preparation.locator('#prompt-textarea').fill('Keep legacy preparation input');
  await preparation.locator('#native-upload').setInputFiles({name:'legacy.txt',mimeType:'text/plain',buffer:Buffer.from('Legacy attachment')});
  const oldEditor=await preparation.locator('#prompt-textarea').elementHandle();
  await preparation.locator('#native-upload').evaluate(input=>{window.originalAttachment=input.files[0];});
  await pane.locator('.pane-branch').click();await expect.poll(()=>branchEvents(f).length).toBe(1);
  await expect(f.page.locator('#cgww-host .pane')).toHaveCount(3);
  await expect(f.page.locator('#cgww-host .pane[data-visual-order="1"]').frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  const keptPane=f.page.locator('#cgww-host .pane[data-visual-order="2"]'),kept=keptPane.frameLocator('iframe');
  const sourceBox=await pane.boundingBox(),childBox=await f.page.locator('#cgww-host .pane[data-visual-order="1"]').boundingBox(),oldBox=await keptPane.boundingBox();
  expect(childBox.x).toBeGreaterThan(sourceBox.x);expect(oldBox.x).toBeGreaterThan(childBox.x);
  await expect(kept.locator('#prompt-textarea')).toHaveText('Keep legacy preparation input');
  expect(await oldEditor.evaluate(node=>node.isConnected)).toBe(true);
  expect(await kept.locator('#native-upload').evaluate(async input=>({same:input.files[0]===window.originalAttachment,bytes:await input.files[0].text()}))).toEqual({same:true,bytes:'Legacy attachment'});
  await preserved(frame,editor);
 }finally{await f.close();}
});

test('BRANCH-HEADER-014 the message actions menu is selected instead of the feedback menu',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',contract:{messageLayout:'turn-key',feedbackMenu:true}});try{
  const {frame,editor,pane}=await setup(f);await expect(frame.locator('[data-turn-key="turn-1"] button[aria-haspopup="menu"]')).toHaveCount(2);
  await pane.locator('.pane-branch').click();await expect.poll(()=>branchEvents(f).length).toBe(1);
  expect(f.siteState().events.filter(event=>event.type==='feedback')).toHaveLength(0);
  await expect(f.page.locator('#cgww-host .pane').nth(1).frameLocator('iframe').locator('#route-title')).toHaveAttribute('data-chat-id','branch0001');
  await expect(f.page.locator('#cgww-host .pane').nth(1).locator('.branch-notice')).toBeHidden();await preserved(frame,editor);
 }finally{await f.close();}
});
