import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';

test('MEM-DEBUG-001 on-demand snapshots expose pane and Undo retention without exposing draft text',async({},info)=>{
 const f=await fixture(info);try{
  const frame=await split(f.page),text='Private diagnostic draft marker';
  await frame.locator('#prompt-textarea').fill(text);await saved(f.page);
  const cdp=await f.context.newCDPSession(f.page),contexts=[];
  cdp.on('Runtime.executionContextCreated',event=>contexts.push(event.context));
  await cdp.send('Runtime.enable');
  let contextId;
  for(const context of contexts){
    const result=await cdp.send('Runtime.evaluate',{contextId:context.id,expression:'typeof globalThis.CGWWDebug',returnByValue:true});
    if(result.result.value==='object'){contextId=context.id;break;}
  }
  expect(contextId).toBeDefined();
  expect(await f.page.evaluate(()=>typeof globalThis.CGWWDebug)).toBe('undefined');
  const read=async()=>{
    const result=await cdp.send('Runtime.evaluate',{contextId,expression:'CGWWDebug.memorySnapshot()',returnByValue:true});
    expect(result.exceptionDetails).toBeUndefined();return result.result.value;
  };
  const before=await read();expect(before.panes).toHaveLength(1);
  expect(before.panes[0].frameDOM.nodes).toBeGreaterThan(0);
  expect(before.panes[0].draftCodeUnits).toBe(text.length);
  expect(before.panes[0].resources.mutationObserver).toBe(true);
  expect(JSON.stringify(before)).not.toContain(text);
  await f.page.locator('#cgww-host .pane').first().getByRole('button',{name:'この列を閉じる',exact:true}).click();
  const closed=await read();expect(closed.panes).toHaveLength(0);
  expect(closed.undo.frameDOM.nodes).toBeGreaterThan(0);
  await f.page.getByRole('button',{name:'閉じた列を元に戻す',exact:true}).click();
  const restored=await read();expect(restored.panes).toHaveLength(1);expect(restored.undo).toBeNull();
  await info.attach('memory-points',{body:Buffer.from(JSON.stringify({before,closed,restored},null,2)),contentType:'application/json'});
  await cdp.detach();
 }finally{await f.close();}
});
