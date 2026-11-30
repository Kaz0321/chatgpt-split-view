import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('PANE-WARNING-001 saved threshold and OFF control actual additions and retain the custom value',async({},info)=>{
 const f=await fixture(info);try{
  await split(f.page);const worker=await f.worker(),id=await worker.evaluate(()=>chrome.runtime.id);
  const options=await f.context.newPage();await options.goto(`chrome-extension://${id}/options.html`);
  const threshold=options.locator('#pane-warning-threshold'),enabled=options.locator('#pane-warning-enabled');
  await expect(threshold).toHaveValue('9');await threshold.fill('2');await options.locator('#save-settings').click();await expect(options.locator('#status')).toContainText('設定を保存しました');
  await f.page.bringToFront();let warnings=0;const dismiss=async dialog=>{warnings++;await dialog.dismiss();};f.page.on('dialog',dismiss);
  await f.page.locator('.overlay-add').click();await expect.poll(()=>warnings).toBe(1);await expect(f.page.locator('#cgww-host .pane')).toHaveCount(1);
  await options.bringToFront();await threshold.fill('');await enabled.uncheck();await expect(threshold).toBeDisabled();await options.locator('#save-settings').click();await expect(options.locator('#status')).toContainText('設定を保存しました');
  await options.reload();await expect(enabled).not.toBeChecked();await expect(threshold).toHaveValue('2');
  await options.screenshot({path:info.outputPath('warning-settings.png'),fullPage:true});
  await f.page.bringToFront();await f.page.locator('.overlay-add').click();await expect(f.page.locator('#cgww-host .pane')).toHaveCount(2);expect(warnings).toBe(1);
  await f.page.getByRole('button',{name:'タブ管理',exact:true}).click();await f.page.locator('.operation-help summary').click();await expect(f.page.locator('.operation-help')).toContainText('30秒以内');await f.page.screenshot({path:info.outputPath('operation-help.png')});
  f.page.off('dialog',dismiss);await options.close();
 }finally{await f.close();}
});
