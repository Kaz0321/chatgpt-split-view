import {expect} from '@playwright/test';
import {test} from './harness.mjs';
import fs from 'node:fs';import path from 'node:path';
import {fixture,split,saved} from './harness.mjs';
test('EVIDENCE-001 traces include new windows and every full context restart',async({},info)=>{
 test.setTimeout(120000);const f=await fixture(info);try{
  const frame=await split(f.page);await frame.locator('#prompt-textarea').fill('evidence recovery marker');await saved(f.page);
  const extra=await f.context.newPage();await extra.goto(f.origin);await extra.evaluate(()=>{console.error('synthetic evidence console');setTimeout(()=>{throw Error('synthetic evidence page error')},0);});
  await expect.poll(()=>extra.evaluate(()=>document.readyState)).toBe('complete');
  for(let i=0;i<2;i++)await f.restart();
 }finally{await f.close();}
 for(let n=1;n<=3;n++){
  const dir=info.outputPath(`attempt-${info.retry}`,`context-${n}`),receipt=JSON.parse(fs.readFileSync(path.join(dir,'receipt.json')));
  expect(receipt.errors).toEqual([]);expect(fs.statSync(path.join(dir,'trace.zip')).size).toBeGreaterThan(100);expect(receipt.artifacts.some(x=>x.file.endsWith('.png'))).toBe(true);
  if(n===1){const events=JSON.parse(fs.readFileSync(path.join(dir,'events.json')));expect(events.filter(x=>x.type==='page').length).toBe(2);expect(events.some(x=>x.type==='pageerror'&&x.message==='synthetic evidence page error')).toBe(true);expect(events.some(x=>x.type==='console'&&x.text==='synthetic evidence console')).toBe(true);}
 }
});
