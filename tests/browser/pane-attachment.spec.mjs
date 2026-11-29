import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';

test('PANES-UNDO-ATTACHMENT-001 close and immediate Undo retain the selected attachment and recover text without sending',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});
 try{
  const frame=await split(f.page),text='Synthetic attachment Undo draft';
  const file={name:'qa-undo.txt',mimeType:'text/plain',buffer:Buffer.from('Harmless synthetic attachment')};
  await frame.locator('#prompt-textarea').fill(text);
  await frame.locator('#native-upload').setInputFiles(file);
  await saved(f.page);
  const files=locator=>locator.evaluate(input=>Array.from(input.files,file=>({name:file.name,size:file.size})));
  const before=await files(frame.locator('#native-upload'));
  expect(before).toEqual([{name:file.name,size:file.buffer.length}]);
  const messages=[...f.siteState().chats.fixture001.messages];
  await f.page.locator('#cgww-host .pane').first().getByRole('button',{name:'この列を閉じる',exact:true}).click();
  await f.page.getByRole('button',{name:'閉じた列を元に戻す',exact:true}).click();
  const restored=f.page.locator('#cgww-host .pane').first().frameLocator('iframe');
  await restored.locator('#native-upload').waitFor();
  const after=await files(restored.locator('#native-upload'));
  await f.page.getByRole('button',{name:'タブ管理',exact:true}).click();
  const recovery=f.page.getByRole('dialog',{name:'タブ管理',exact:true}).locator('.draft-recovery textarea');
  await expect(recovery).toHaveValue(text);
  expect(f.siteState().chats.fixture001.messages).toEqual(messages);
  await info.attach('attachment-observations',{body:Buffer.from(JSON.stringify({before,after,recoveredText:await recovery.inputValue(),messagesUnchanged:true},null,2)),contentType:'application/json'});
  // The original failing acceptance assertion is unchanged by the fix.
  expect(after,'The LIVE-PANES attachment requirement also applies to close/Undo').toEqual(before);
 }finally{await f.close();}
});

for(const [id,route] of [['002','undo'],['003','sidebar'],['004','history'],['005','group'],['006','group-new-chat']]){
 test(`PANES-UNDO-ATTACHMENT-${id} ${route} reuses the exact live document and attachment bytes`,async({},info)=>{
  const f=await fixture(info,{site:'interactions',startPath:route==='group-new-chat'?'/':'/c/fixture001'});
  try{
   const page=f.page,frame=await split(page),pane=page.locator('#cgww-host .pane').first();
   const content='Synthetic upload bytes '+route,text='Unsent '+route;
   await frame.locator('#prompt-textarea').fill(text);
   await frame.locator('#native-upload').setInputFiles({name:'retained.txt',mimeType:'text/plain',buffer:Buffer.from(content)});
   const original=await pane.locator('iframe').elementHandle();
   await frame.locator('#native-upload').evaluate(input=>{window.__retentionProbe={doc:document,input,file:input.files[0],editor:document.querySelector('#prompt-textarea')};});
   const menu=page.getByRole('dialog',{name:'タブ管理',exact:true});
   if(route.startsWith('group')){
    await page.getByRole('button',{name:'タブ管理',exact:true}).click();
    await menu.getByRole('button',{name:'グループを保存',exact:true}).click();
    await menu.getByRole('textbox',{name:'タブグループ名',exact:true}).fill('Synthetic retained group');
    await menu.getByRole('button',{name:'名前を付けて保存',exact:true}).click();
    await expect(menu.getByRole('button',{name:/Synthetic retained group/})).toBeVisible();
    await menu.getByRole('button',{name:'メニューを閉じる',exact:true}).click();
   }
   await saved(page);const messages=f.siteState().chats.fixture001.messages;
   await pane.getByRole('button',{name:'この列を閉じる',exact:true}).click();
   await expect(page.locator('#cgww-host .pane')).toHaveCount(0);
   await expect(page.locator('#cgww-host .closed-pane')).toBeHidden();
   expect(await original.evaluate(e=>e.isConnected)).toBe(true);
   if(route==='undo')await page.getByRole('button',{name:'閉じた列を元に戻す',exact:true}).click();
   if(route==='sidebar')await page.locator('#history-fixture001').click();
   if(route==='history'||route.startsWith('group')){
    await page.getByRole('button',{name:'タブ管理',exact:true}).click();
    if(route==='history'){
     await menu.getByRole('button',{name:/閉じた履歴/}).click();
     await menu.getByRole('button',{name:/ — .*\/c\/fixture001$/}).click();
    }else{
     page.once('dialog',dialog=>dialog.accept());await menu.getByRole('button',{name:/Synthetic retained group/}).click();
    }
    await menu.getByRole('button',{name:'メニューを閉じる',exact:true}).click();
   }
   await expect(page.locator('#cgww-host .pane')).toHaveCount(1);
   await expect(page.locator('#cgww-host .closed-pane')).toHaveCount(0);
   expect(await original.evaluate(e=>e===e.getRootNode().querySelector('.pane iframe'))).toBe(true);
   const restored=page.locator('#cgww-host .pane').first().frameLocator('iframe');
   const state=await restored.locator('#native-upload').evaluate(async input=>{
    const p=window.__retentionProbe;
    return {sameDoc:p?.doc===document,sameInput:p?.input===input,sameFile:p?.file===input.files[0],sameEditor:p?.editor===document.querySelector('#prompt-textarea'),bytes:await input.files[0]?.text()};
   });
   expect(state).toEqual({sameDoc:true,sameInput:true,sameFile:true,sameEditor:true,bytes:content});
   await expect(restored.locator('#prompt-textarea')).toHaveText(text);
   await restored.locator('#prompt-textarea').fill(text+' edited');await saved(page);
   expect(f.siteState().chats.fixture001.messages).toEqual(messages);
   // After Undo, editor listeners must still save the same pane object.
   await page.reload();await page.getByRole('button',{name:'タブ管理',exact:true}).click();
   const recovery=page.getByRole('dialog',{name:'タブ管理',exact:true}).locator('.draft-recovery');
   await recovery.locator('summary').click();
   const texts=[];for(let i=0;i<await recovery.locator('select option').count();i++){await recovery.locator('select').selectOption(String(i));texts.push(await recovery.locator('textarea').inputValue());}
   expect(texts).toContain(text+' edited');
  }finally{await f.close();}
 });
}
