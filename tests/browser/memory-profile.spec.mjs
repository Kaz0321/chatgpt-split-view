import {expect} from '@playwright/test';
import {test,fixture,split,saved} from './harness.mjs';
import fs from 'node:fs';
import {identity} from '../../scripts/qa/contracts.mjs';

test('MEM-PROFILE-001 compare pane DOM and retained resources across expansion folding and close',async({},info)=>{
 test.setTimeout(120000);
 const f=await fixture(info),samples=[];try{
  const cdp=await f.context.newCDPSession(f.page),contexts=[];
  cdp.on('Runtime.executionContextCreated',e=>contexts.push(e.context));await cdp.send('Runtime.enable');
  let contextId;
  for(const context of contexts){
   const r=await cdp.send('Runtime.evaluate',{contextId:context.id,expression:'typeof CGWWDebug',returnByValue:true});
   if(r.result.value==='object'){contextId=context.id;break;}
  }
  expect(contextId).toBeDefined();
  const sample=async label=>{
   // Diagnostic GC stabilizes comparison; these are not normal runtime timings.
   await cdp.send('HeapProfiler.collectGarbage');
   const result=await cdp.send('Runtime.evaluate',{contextId,expression:'CGWWDebug.memorySnapshot()',returnByValue:true});
   expect(result.exceptionDetails).toBeUndefined();
   const snapshot=result.result.value;
   const regions=await cdp.send('Runtime.evaluate',{contextId,returnByValue:true,expression:`Array.from(document.getElementById('cgww-host').shadowRoot.querySelectorAll('iframe'),(frame,index)=>{
     const doc=frame.contentDocument;
     return {index,regions:Object.fromEntries(['#transcript','.composer','aside'].map(selector=>[selector,CGWWDebug.inspectElement(doc?.querySelector(selector))]))};
   })`});
   expect(regions.exceptionDetails).toBeUndefined();
   expect(regions.result.value.length).toBe(snapshot.panes.filter(p=>p.frameDOM.status==='ok').length+(snapshot.undo?.frameDOM.status==='ok'?1:0));
   samples.push({label,snapshot,regions:regions.result.value,dom:await cdp.send('Memory.getDOMCounters'),heap:await cdp.send('Runtime.getHeapUsage'),frames:f.page.frames().length});
  };
  const seed=async index=>{
   const frame=f.page.locator('#cgww-host .pane').nth(index).frameLocator('iframe');
   await frame.locator('#prompt-textarea').fill('Synthetic draft '.repeat(256));
   await frame.locator('#transcript').evaluate(el=>{
    const fragment=document.createDocumentFragment();
    for(let i=0;i<200;i++){
     const article=document.createElement('article');article.dataset.messageAuthorRole=i%2?'assistant':'user';
     const paragraph=document.createElement('p');paragraph.textContent='Synthetic benchmark text. '.repeat(40);
     article.append(paragraph);fragment.append(article);
    }
    el.replaceChildren(fragment);
   });await saved(f.page);
  };
  await sample('original');await split(f.page);await seed(0);await sample('one-pane');
  for(let i=1;i<5;i++){
   await f.page.locator('#cgww-host').getByRole('button',{name:'新しいチャット',exact:true}).click();
   await seed(i);if(i===2)await sample('three-panes');
  }
  await sample('five-panes');
  for(let i=0;i<5;i++)await f.page.locator('#cgww-host .pane').nth(i).getByRole('button',{name:'この列を折りたたむ',exact:true}).click();
  await sample('five-folded');
  for(let i=0;i<5;i++)await f.page.locator('#cgww-host .pane').nth(i).getByRole('button',{name:'この列を復元',exact:true}).click();
  await f.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();await sample('original-view-retained');
  await f.page.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  for(let i=0;i<5;i++)await f.page.locator('#cgww-host .pane').last().getByRole('button',{name:'この列を閉じる',exact:true}).click();
  await sample('closed-undo-retained');
  await expect(f.page.locator('#cgww-host iframe')).toHaveCount(0,{timeout:35000});
  await sample('undo-expired');
  expect(samples.find(s=>s.label==='five-panes').snapshot.panes).toHaveLength(5);
  expect(samples.at(-1).snapshot.undo).toBeNull();
  fs.writeFileSync(info.outputPath('memory-profile.json'),JSON.stringify({
   scope:'Synthetic local fixture, 200 messages and 4096 draft characters per pane; forced GC before each sample; CDP heap and DOM counters are target-wide, not element attribution or actual ChatGPT workload.',
   identity:identity(process.cwd()),samples},null,2));
  await cdp.detach();
 }finally{await f.close();}
});
