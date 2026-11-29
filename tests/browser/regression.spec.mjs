import {expect} from '@playwright/test';
import {test} from './harness.mjs';
import {fixture,split,saved} from './harness.mjs';
test('NATIVE-001 extension absent: search, keyboard, menus and composer operate',async({},info)=>{
 const f=await fixture(info,{extension:false});try{const p=f.page;await expect(p.locator('#cgww-host')).toHaveCount(0);await p.locator('#search-open').click();await p.locator('#native-query').fill('fixture');await p.locator('#search-result').click();await expect(p).toHaveURL(f.origin+'/c/fixture-b');await p.keyboard.press('Control+k');await expect(p.getByRole('dialog')).toBeVisible();await p.keyboard.press('Escape');for(const [id,label] of [['profile','プロフィール'],['model','モデル'],['tools','ツール']]){await p.locator('#'+id+'-open').click();await p.getByRole('menuitem',{name:label+'選択'}).click();}await p.locator('#prompt-textarea').fill('synthetic native draft');await expect(p.locator('#prompt-textarea')).toHaveText('synthetic native draft');}finally{await f.close();}
});
test('NATIVE-002 extension installed but disabled: native search remains usable',async({},info)=>{const f=await fixture(info);try{await f.page.locator('#search-open').click();await f.page.locator('#native-query').fill('missing');await expect(f.page.locator('#native-results')).toHaveText('結果なし');await f.page.locator('#cancel').click();await expect(f.page.locator('#prompt-textarea')).toBeVisible();}finally{await f.close();}});
test('NATIVE-003 active split: search dialog hit testing, nested dialogs and live draft preservation',async({},info)=>{
 const f=await fixture(info);try{const p=f.page,frame=await split(p);await frame.locator('#prompt-textarea').fill('synthetic live draft');await frame.locator('#prompt-textarea').evaluate(e=>e.dataset.identity='preserved');
 for(let n=0;n<2;n++){await p.locator('#search-open').click();await expect(p.getByRole('dialog',{name:'チャット検索',exact:true})).toBeVisible();await p.locator('#native-query').fill('fixture');await p.locator('#nested').click();await expect(p.getByRole('dialog',{name:'詳細',exact:true})).toBeVisible();await p.locator('#nested-close').click();await expect(p.locator('#cgww-host')).toBeHidden();await p.locator('#cancel').click();await expect(frame.locator('#prompt-textarea')).toHaveText('synthetic live draft');await expect(frame.locator('#prompt-textarea')).toHaveAttribute('data-identity','preserved');}
 await p.keyboard.press('Control+k');await p.locator('#native-query').fill('fixture');await p.locator('#search-result').click();await expect(p).toHaveURL(f.origin+'/c/fixture-b');
 }finally{await f.close();}
});
test('NATIVE-004 active split: project dialog and profile menu stay clickable',async({},info)=>{const f=await fixture(info);try{const p=f.page;await split(p);await p.locator('#project-open').click();await p.locator('#native-query').fill('Synthetic Project');await p.locator('#cancel').click();await p.locator('#profile-open').click();await p.getByRole('menuitem',{name:'プロフィール選択'}).click();expect(await p.evaluate(()=>fixtureEvents)).toContain('プロフィール');}finally{await f.close();}});
test('NATIVE-005 original view returns without replacing split composer',async({},info)=>{const f=await fixture(info);try{const p=f.page,frame=await split(p);await frame.locator('#prompt-textarea').fill('synthetic preserved');await p.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();await p.locator('#search-open').click();await p.locator('#native-query').fill('missing');await p.locator('#cancel').click();await p.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();await expect(frame.locator('#prompt-textarea')).toHaveText('synthetic preserved');}finally{await f.close();}});
test('DRAFT-001 simulated send clears same editor and stays empty after two full browser restarts',async({},info)=>{test.setTimeout(120000);const f=await fixture(info);try{let p=f.page;const frame=await split(p);await frame.locator('#prompt-textarea').fill('synthetic sent text');await saved(p);await frame.locator('#send').click();await expect(frame.locator('#prompt-textarea')).toHaveText('');await saved(p);for(let n=0;n<2;n++){p=await f.restart();await expect(p.frameLocator('#cgww-host iframe').first().locator('#prompt-textarea')).toHaveText('');}}finally{await f.close();}});
test('DRAFT-002 unsent text survives two full browser restarts',async({},info)=>{test.setTimeout(120000);const f=await fixture(info);try{let p=f.page;const frame=await split(p);await frame.locator('#prompt-textarea').fill('synthetic unsent text');await saved(p);for(let n=0;n<2;n++){p=await f.restart();await expect(p.frameLocator('#cgww-host iframe').first().locator('#prompt-textarea')).toHaveText('');await assertRecovery(f,p,'synthetic unsent text');await saved(p);}}finally{await f.close();}});
test('DRAFT-003 failed send preserves text and host editor replacement does not replay',async({},info)=>{const f=await fixture(info);try{const p=f.page,frame=await split(p);await frame.locator('#prompt-textarea').fill('synthetic failed text');await frame.locator('#fail').click();await expect(frame.locator('#prompt-textarea')).toHaveText('synthetic failed text');await frame.locator('#replace').click();await expect(frame.locator('#prompt-textarea')).toHaveText('');await saved(p);}finally{await f.close();}});

async function assertRecovery(f,p,value){
 const menu=p.getByRole('dialog',{name:'タブ管理',exact:true});
 if(!await menu.isVisible())await p.getByRole('button',{name:'タブ管理',exact:true}).click();
 const details=menu.locator('details').filter({has: p.locator('summary', {hasText:'退避テキスト'})});
 await expect(details).toHaveCount(1);
 if(!await details.getAttribute('open'))await details.locator('summary').click();
 await expect(details.locator('select option')).toHaveCount(1);
 await expect(details.locator('textarea')).toHaveValue(value);
 await f.context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.origin});
 await details.getByRole('button',{name:'コピー',exact:true}).click();
 expect(await p.evaluate(()=>navigator.clipboard.readText())).toBe(value);
 await expect(p.frameLocator('#cgww-host iframe').first().locator('#prompt-textarea')).toHaveText('');
}
for(const sent of [true,false]){
 test(`DRAFT-${sent?'004':'005'} old group ${sent?'sent':'unsent'} text remains manually recoverable across repeated restores and restarts`,async({},info)=>{
  test.setTimeout(120000);const f=await fixture(info);try{
   let p=f.page;const frame=await split(p),value=sent?'synthetic old sent':'synthetic old unsent';
   await frame.locator('#prompt-textarea').fill(value);await saved(p);
   const menu=p.getByRole('dialog',{name:'タブ管理',exact:true});
   if(!await menu.isVisible())await p.getByRole('button',{name:'タブ管理',exact:true}).click();
   await menu.getByRole('button',{name:'グループを保存',exact:true}).click();
   await menu.getByRole('textbox',{name:'タブグループ名',exact:true}).fill('Synthetic old group');
   await menu.getByRole('button',{name:'名前を付けて保存',exact:true}).click();
   await expect(menu.getByRole('button',{name:/Synthetic old group/})).toBeVisible();
   if(sent)await frame.locator('#send').click();
   await saved(p);
   for(let n=0;n<2;n++){
    p=await f.restart();
    await assertRecovery(f,p,value);
    p.on('dialog',dialog=>dialog.accept());
    for(let j=0;j<2;j++){
     await p.getByRole('button',{name:/Synthetic old group/}).click();await saved(p);
     await assertRecovery(f,p,value);
    }
   }
  }finally{await f.close();}
 });
}
