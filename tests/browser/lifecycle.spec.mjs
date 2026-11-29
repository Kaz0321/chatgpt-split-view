import {expect} from '@playwright/test';
import {test} from './harness.mjs';
import {fixture,split,saved,bounded} from './harness.mjs';
import fs from 'node:fs';

test('MV3-001 worker termination resumes durable saving and cold reload preserves recovery',async({},info)=>{
 test.setTimeout(120000);const f=await fixture(info);try{
  const frame=await split(f.page),text='SV QA worker durable marker';await frame.locator('#prompt-textarea').fill(text);await saved(f.page);
  const original=await f.worker(),id=new URL(original.url()).host;const cdp=await f.context.newCDPSession(f.page);
  await original.evaluate(()=>{globalThis.__qaLifecycleToken='volatile marker';});
  const {targetInfos}=await cdp.send('Target.getTargets');const target=targetInfos.find(t=>t.type==='service_worker'&&t.url===original.url());expect(target).toBeTruthy();
  expect((await cdp.send('Target.closeTarget',{targetId:target.targetId})).success).toBe(true);
  // Playwright preserves the Worker handle across MV3 idle suspension. Loss of
  // this independent volatile marker proves a new execution context was used.
  await frame.locator('#prompt-textarea').fill(text+' resumed');await saved(f.page);
  const resumed=await f.worker();expect(new URL(resumed.url()).host).toBe(id);
  await expect.poll(async()=>{try{return await (await f.worker()).evaluate(()=>globalThis.__qaLifecycleToken);}catch(e){if(/Service worker restarted/.test(e.message))return 'restarting';throw e;}}).toBeUndefined();
  await f.page.reload();await expect(f.page.locator('#cgww-host')).toBeAttached();
  await f.page.getByRole('button',{name:'タブ管理',exact:true}).click();
  const details=f.page.getByRole('dialog',{name:'タブ管理',exact:true}).locator('details').filter({has:f.page.locator('summary',{hasText:'退避テキスト'})});
  await details.locator('summary').click();await expect(details.locator('textarea')).toHaveValue(text+' resumed');
  // Command-line sideloading disables this test installation on runtime.reload().
  // Reload the owned browser from the same profile/install path instead; hot
  // extension reload remains an explicit release-environment check.
  const reloaded=await f.restart();expect(new URL((await f.worker()).url()).host).toBe(id);
  await reloaded.getByRole('button',{name:'タブ管理',exact:true}).click();
  const restored=reloaded.getByRole('dialog',{name:'タブ管理',exact:true}).locator('details').filter({has:reloaded.locator('summary',{hasText:'退避テキスト'})});await restored.locator('summary').click();await expect(restored.locator('textarea')).toHaveValue(text+' resumed');
  await expect(reloaded.frameLocator('#cgww-host iframe').first().locator('#prompt-textarea')).toBeEmpty();
  // Prior CDP session closed with the first owned browser.
 }finally{await f.close();}
});

test('MEM-LOCAL-001 repeated pane collapse and close release loaded frames without cumulative growth',async({},info)=>{
 test.setTimeout(120000);const f=await fixture(info);const samples=[];try{
  await split(f.page);const pane=f.page.locator('#cgww-host .pane').first();
  const cdp=await f.context.newCDPSession(f.page);await cdp.send('Performance.enable');
  for(let i=0;i<7;i++){
   const start=performance.now();await pane.getByRole('button',{name:'この列を折りたたむ',exact:true}).click();await pane.getByRole('button',{name:'この列を復元',exact:true}).click();
   await expect(pane.frameLocator('iframe').locator('#prompt-textarea')).toBeVisible();
   const dom=await cdp.send('Memory.getDOMCounters');samples.push({iteration:i,documents:dom.documents,nodes:dom.nodes,loadedFrames:f.page.frames().length,resumeMs:performance.now()-start});
  }
  expect(new Set(samples.map(s=>s.loadedFrames)).size).toBe(1);
  // Close preserves only the latest live document for the advertised Undo window.
  // Repeated closes must never accumulate hidden frames, then the real timer
  // must release the final one without requiring another user action.
  for(let i=0;i<3;i++){
   await pane.getByRole('button',{name:'この列を閉じる',exact:true}).click();
   await expect(f.page.locator('#cgww-host .pane')).toHaveCount(0);
   await expect(f.page.locator('#cgww-host .closed-pane iframe')).toHaveCount(1);
   await expect.poll(()=>f.page.frames().length).toBe(2);
   if(i<2){await f.page.locator('#cgww-host').getByRole('button',{name:'新しいチャット',exact:true}).click();await expect(pane.frameLocator('iframe').locator('#prompt-textarea')).toBeVisible();}
  }
  await expect(f.page.locator('#cgww-host iframe')).toHaveCount(0,{timeout:35000});
  await expect.poll(()=>f.page.frames().length).toBe(1);
  const values=samples.map(s=>s.resumeMs).sort((a,b)=>a-b),median=values[Math.floor(values.length/2)];
  // Measurements are reported as a calibration, never as a fabricated performance SLA.
  fs.writeFileSync(info.outputPath('performance.json'),JSON.stringify({scope:'Local fixture; no forced GC; retained Documents are diagnostic',samples,medianMs:median,minMs:values[0],maxMs:values.at(-1),releaseThreshold:null,reason:'Cross-run calibration is required before a performance release threshold'},null,2));await cdp.detach();
 }finally{await f.close();}
});
