import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';

test('HIDDEN-RESOURCES-001 hidden panes release visual observers but preserve editing, attachments and same-document restore',async({},info)=>{
 const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001'});try{
  const frame=await split(f.page),pane=f.page.locator('#cgww-host .pane').first();
  const text='Hidden pane recovery marker';await frame.locator('#prompt-textarea').fill(text);
  await frame.locator('#native-upload').setInputFiles({name:'keep.txt',mimeType:'text/plain',buffer:Buffer.from('keep attachment')});await saved(f.page);
  const editor=await frame.locator('#prompt-textarea').elementHandle();
  const cdp=await f.context.newCDPSession(f.page),contexts=[];
  cdp.on('Runtime.executionContextCreated',e=>contexts.push(e.context));await cdp.send('Runtime.enable');
  let contextId;
  for(const c of contexts){const r=await cdp.send('Runtime.evaluate',{contextId:c.id,expression:'typeof CGWWDebug',returnByValue:true});if(r.result.value==='object'){contextId=c.id;break;}}
  expect(contextId).toBeDefined();
  const read=async()=>{const r=await cdp.send('Runtime.evaluate',{contextId,expression:'CGWWDebug.memorySnapshot()',returnByValue:true});expect(r.exceptionDetails).toBeUndefined();return r.result.value;};
  const assertHidden=async()=>{
   await expect.poll(async()=>{const s=await read();return (s.panes[0]||s.undo).resources.navigationObserver;}).toBe(false);
   const s=await read(),p=s.panes[0]||s.undo;expect(p.resources.draftRecovery).toBe(true);expect(p.resources.mutationObserver).toBe(true);
   expect(p.resources.visualSuspended).toBe(true);expect(p.resources.pendingNavigationNodes).toBe(0);
  };
  const assertRetained=async()=>{
   await expect.poll(async()=>(await read()).panes[0].resources.navigationObserver).toBe(true);
   expect((await read()).panes[0].resources.visualSuspended).toBe(false);
   expect(await editor.evaluate(e=>e.isConnected)).toBe(true);
   expect(await frame.locator('#native-upload').evaluate(async e=>({name:e.files[0].name,text:await e.files[0].text()}))).toEqual({name:'keep.txt',text:'keep attachment'});
  };
  for(let i=0;i<2;i++){
   await pane.getByRole('button',{name:'この列を折りたたむ',exact:true}).click();await assertHidden();
   await frame.locator('#prompt-textarea').evaluate(e=>{e.textContent+='!';e.dispatchEvent(new Event('input',{bubbles:true}));});await saved(f.page);
   expect((await read()).panes[0].draftCodeUnits).toBe(text.length+i+1);await assertHidden();
   await frame.locator('#prompt-textarea').evaluate(e=>e.ownerDocument.getElementById('cgww-frame-nav-hide')?.remove());
   await pane.getByRole('button',{name:'この列を復元',exact:true}).click();await assertRetained();
   await expect(frame.locator('#cgww-frame-nav-hide')).toHaveCount(1);
   await expect.poll(async()=>(await read()).panes[0].resources.navigationObserver).toBe(true);
  }
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();await assertHidden();
  // A host-side clear without an input event must still be observed while hidden.
  await frame.locator('#prompt-textarea').evaluate(e=>{e.textContent='';});
  await expect.poll(async()=>(await read()).panes[0].draftCodeUnits).toBe(0);
  expect((await read()).panes[0].backupCodeUnits).toBeGreaterThanOrEqual(text.length+2);
  await f.page.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();await assertRetained();
  await expect(frame.locator('#prompt-textarea')).toBeEmpty();
  await pane.getByRole('button',{name:'この列を閉じる',exact:true}).click();await assertHidden();
  await f.page.getByRole('button',{name:'閉じた列を元に戻す',exact:true}).click();await assertRetained();
  expect(f.siteState().events.filter(e=>e.type==='send')).toHaveLength(0);
  await cdp.detach();
 }finally{await f.close();}
});
