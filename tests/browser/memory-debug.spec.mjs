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

test('MEM-DEBUG-002 compare main and folded panes, sort image load and retain a private-free report',async({},info)=>{
 const f=await fixture(info);try{
  const frame=await split(f.page),host=f.page.locator('#cgww-host');
  const prompt=frame.locator('#prompt-textarea'),secret='Private example 19273';
  await prompt.fill(secret);await saved(f.page);
  await host.getByRole('button',{name:'新しいチャット',exact:true}).click();
  const panes=host.locator('.pane'),second=panes.nth(1);
  await second.frameLocator('iframe').locator('#transcript').evaluate(el=>{
    const canvas=document.createElement('canvas');
    canvas.width=2048;canvas.height=2048;el.append(canvas);
  });
  await second.locator('.pane-fold').click();
  const dialog=host.getByRole('dialog',{name:'メモリ診断'});
  async function open(){
    await host.getByRole('button',{name:'タブ管理',exact:true}).click();
    await host.getByRole('button',{name:'メモリ診断',exact:true}).click();
    await expect(dialog).toBeVisible();
  }
  await open();
  const rows=dialog.locator('tbody tr');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText('メイン画面');
  await expect(rows.nth(3)).toContainText('折りたたみ');
  await expect(rows.nth(3)).toContainText('16 MiB');
  await expect(rows.nth(2)).not.toContainText('16 MiB');
  await expect(dialog).not.toContainText(secret);
  await expect(dialog).toContainText('割当量を取得できません');
  await dialog.locator('select').selectOption('pixels');
  await expect(rows.nth(2)).toContainText('タブ 2');
  await dialog.getByRole('button',{name:'再計測'}).click();
  await expect(rows.nth(2)).toContainText('±0 B');
  await dialog.getByRole('button',{name:'比較元に固定'}).click();
  await second.frameLocator('iframe').locator('canvas').evaluate(c=>c.width=3072);
  await dialog.getByRole('button',{name:'再計測'}).click();
  await expect(rows.nth(2)).toContainText('+8 MiB');
  await f.page.screenshot({path:info.outputPath('panel.png')});
  await f.page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await second.locator('.pane-folded-close').click();
  await open();
  await expect(rows.nth(2)).toContainText('復元待ち');
  await expect(rows.nth(2)).toContainText('24 MiB');
  await expect(rows.nth(2)).toContainText('+8 MiB');
  await dialog.getByRole('button',{name:'固定を解除'}).click();
  await expect(rows.nth(2)).not.toContainText('+8 MiB');
  await dialog.getByRole('button',{name:'閉じる',exact:true}).click();
  await host.getByRole('button',{name:'閉じた列を元に戻す',exact:true}).click();
  await expect(prompt).toHaveText(secret);
 }finally{await f.close();}
});

test('MEM-DEBUG-003 isolated Chromium attributes bytes to two same-URL panes independently',async({},info)=>{
 const f=await fixture(info);try{
  const {page}=f;
  // Set headers for this local fixture only. Production never changes isolation.
  await page.route(f.origin+'/**',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,headers:{...response.headers(),
      'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}});
  });
  await page.reload();await split(page);
  const host=page.locator('#cgww-host');
  await host.locator('.overlay-add').click();
  // Check readiness from the top document before accessing the child worlds.
  // Give each same-URL window a distinct, retained allocation for the UA sample.
  const frames=host.locator('.pane iframe');
  await expect.poll(()=>frames.evaluateAll(els=>els.map(e=>e.contentDocument?.readyState))).toEqual(['complete','complete']);
  await host.locator('.pane').last().frameLocator('iframe').locator('#prompt-textarea').waitFor();
  for(const [index,mib] of [4,16].entries()){
    await host.locator('.pane').nth(index).frameLocator('iframe').locator('#transcript').evaluate((_,size)=>{
      window.fixtureAllocation=new Uint8Array(size*1024*1024).fill(42);
    },mib);
  }
  const urls=await host.locator('.pane iframe').evaluateAll(els=>els.map(e=>e.src));
  expect(urls).toHaveLength(2);expect(urls[0]).toBe(urls[1]);
  await host.getByRole('button',{name:'タブ管理',exact:true}).click();
  await host.getByRole('button',{name:'メモリ診断',exact:true}).click();
  const dialog=host.locator('.memory-panel');
  await dialog.getByRole('button',{name:'詳細計測'}).click();
  // Complete the deferred UA sample promptly in this disposable browser.
  const session=await f.context.newCDPSession(page);
  await session.send('HeapProfiler.collectGarbage');
  await session.detach();
  await expect(dialog).toContainText('対象を特定できた分');
  const rows=dialog.locator('tbody tr');
  for(const i of [0,2,3])await expect(rows.nth(i).locator('td').first()).toHaveText(/[0-9] (?:[KMG]i)?B/);
  const numbers=await Promise.all([2,3].map(i=>rows.nth(i).locator('td').first().textContent()));
  for(const text of numbers)expect(text).toMatch(/ MiB$/);
  const [a,b]=numbers.map(n=>Number.parseFloat(n));
  expect(a).toBeGreaterThanOrEqual(4);
  expect(b).toBeGreaterThanOrEqual(16);
  expect(b-a).toBeGreaterThan(8);
  await expect(rows.nth(1).locator('td').first()).toHaveText('—');
  await page.screenshot({path:info.outputPath('detailed.png')});
 }finally{await f.close();}
});
