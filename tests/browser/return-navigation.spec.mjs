import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

// Site-only navigation contracts. An SPA may replace a header or retain its
// previous route behind hidden/class state. No extension state is injected.
async function installNavigation(page,transition){
 await page.evaluate(transition=>{
  const previous=document.querySelector('main > header');
  const next=document.createElement('header');next.id='next-route-header';next.hidden=true;
  const label=document.createElement('span');label.textContent='Fixture B';next.append(label);
  let oldRoute=previous;
  if(transition==='hidden-ancestor'){
   oldRoute=document.createElement('div');previous.before(oldRoute);oldRoute.append(previous);
  }
  previous.id='previous-route-header';oldRoute.after(next);
  const style=document.createElement('style');style.textContent='.retired-native-route{display:none!important}';document.head.append(style);
  const button=document.createElement('button');button.id='native-route-transition';button.textContent='別の会話へ移動';
  button.onclick=()=>{
   history.pushState({},'','/c/fixture-b');document.querySelector('#route-title').textContent='Fixture B';
   if(transition==='replace-body'){
    const replacement=document.createElement('body');
    const main=document.createElement('main'),header=document.createElement('header');
    header.textContent='Fixture B';main.append(header);replacement.append(main);document.body.replaceWith(replacement);return;
   }
   if(transition==='temporarily-hidden-body'){
    document.body.hidden=true;setTimeout(()=>{document.body.hidden=false;},100);
   }
   if(transition==='replace')oldRoute.remove();
   else if(transition==='hidden-ancestor')oldRoute.hidden=true;
   else oldRoute.classList.add('retired-native-route');
   next.hidden=false;
  };
  document.querySelector('nav').append(button);
 },transition);
}

test('NATIVE-RETURN-006 native modal keeps the return control inside the inert app until cancellation',async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});
 try{
  const p=f.page,frame=await split(p);
  await frame.locator('#prompt-textarea').fill('Synthetic modal-boundary draft');
  await p.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await p.evaluate(()=>{
   const main=document.querySelector('main');
   const trigger=document.createElement('button');trigger.textContent='本体ダイアログを開く';main.append(trigger);
   trigger.onclick=()=>{
    main.inert=true;main.setAttribute('aria-hidden','true');
    const modal=document.createElement('div');modal.id='site-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','本体ダイアログ');modal.style.cssText='position:fixed;inset:20% 25%;z-index:1000;background:white;border:1px solid #777;padding:24px';
    const cancel=document.createElement('button');cancel.textContent='取り消す';modal.append(cancel);document.body.append(modal);cancel.focus();
    cancel.onclick=()=>{main.inert=false;main.removeAttribute('aria-hidden');modal.remove();trigger.focus();};
   };
  });
  await p.getByRole('button',{name:'本体ダイアログを開く',exact:true}).click();
  await expect(p.getByRole('dialog',{name:'本体ダイアログ',exact:true})).toBeVisible();
  await expect(p.locator('#cgww-return')).not.toHaveJSProperty('parentElement',null);
  expect(await p.locator('#cgww-return').evaluate(e=>!!e.closest('main[inert]'))).toBe(true);
  await p.keyboard.press('Tab');
  expect(await p.evaluate(()=>document.activeElement?.id==='cgww-return')).toBe(false);
  await p.getByRole('button',{name:'取り消す',exact:true}).click();
  await p.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  await expect(frame.locator('#prompt-textarea')).toHaveText('Synthetic modal-boundary draft');
 }finally{await f.close();}
});

test('NATIVE-RETURN-007 HTML dialog close restores a deferred return button without another site mutation',async({},info)=>{
 const f=await fixture(info,{startPath:'/c/fixture-a'});
 try{
  const p=f.page,frame=await split(p);
  await frame.locator('#prompt-textarea').fill('Synthetic HTML dialog draft');
  await p.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await p.evaluate(()=>{
   const trigger=document.createElement('button');trigger.textContent='標準ダイアログを開く';document.querySelector('nav').append(trigger);
   trigger.onclick=()=>{
    const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','標準ダイアログ');
    const close=document.createElement('button');close.textContent='ダイアログを閉じる';close.onclick=()=>dialog.close();dialog.append(close);document.body.append(dialog);dialog.showModal();
    const next=document.createElement('header');next.textContent='新しい見出し';document.querySelector('main > header').replaceWith(next);
   };
  });
  await p.getByRole('button',{name:'標準ダイアログを開く',exact:true}).click();
  await expect(p.getByRole('dialog',{name:'標準ダイアログ',exact:true})).toBeVisible();
  await expect(p.locator('#cgww-return')).toHaveCount(0);
  await p.getByRole('button',{name:'ダイアログを閉じる',exact:true}).click();
  await p.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true}).click();
  await expect(frame.locator('#prompt-textarea')).toHaveText('Synthetic HTML dialog draft');
 }finally{await f.close();}
});

for(const [id,transition] of [['001','replace'],['002','retained-hidden'],['003','hidden-ancestor'],['004','replace-body'],['005','temporarily-hidden-body']]){
 test(`NATIVE-RETURN-${id} ${transition} route keeps the split return control reachable and preserves the same draft`,async({},info)=>{
  const f=await fixture(info,{startPath:'/c/fixture-a'});
  try{
   const p=f.page,frame=await split(p),draft='Synthetic draft before native navigation';
   await frame.locator('#prompt-textarea').fill(draft);
   await frame.locator('#prompt-textarea').evaluate(editor=>editor.dataset.untouched='original');
   await p.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
   await installNavigation(p,transition);
   await p.getByRole('button',{name:'別の会話へ移動',exact:true}).click();
   await expect(p).toHaveURL(f.origin+'/c/fixture-b');
   const back=p.getByRole('button',{name:'メインチャット表示中。分割表示に戻る',exact:true});
   await expect(back,{message:'Native navigation must leave a visible, normally clickable return control'}).toBeVisible();
   await back.click();
   await expect(frame.locator('#prompt-textarea')).toHaveText(draft);
   await expect(frame.locator('#prompt-textarea')).toHaveAttribute('data-untouched','original');
   await expect(p.locator('#cgww-host iframe')).toHaveCount(1);
   await expect(frame.locator('#transcript')).toHaveText('');
  }finally{await f.close();}
 });
}
