import {expect} from '@playwright/test';
import {test,fixture,split} from './harness.mjs';

test('SIDEBAR-REGION-005 native history, tab manager and board share one live width',async({},info)=>{
 const f=await fixture(info);
 try{
  const p=f.page,aside=p.locator('#app-shell-sidebar'),menu=p.locator('#cgww-overlay-menu');
  await aside.evaluate(e=>e.style.width='292px');
  const frame=await split(p);
  await frame.locator('#prompt-textarea').fill('retain width draft');
  const handle=p.getByRole('separator',{name:'左一覧の幅'});
  const check=width=>expect.poll(()=>p.evaluate(()=>{
   const root=document.querySelector('#cgww-host').shadowRoot;
   const sidebar=document.querySelector('aside').getBoundingClientRect();
   return [sidebar.width,sidebar.right,root.querySelector('.overlay-menu').getBoundingClientRect().right,
    root.querySelector('.board').getBoundingClientRect().left,root.querySelector('.sidebar-resize').getBoundingClientRect().left+3];
  })).toEqual([width,...Array(4).fill(40+width)]);
  await p.getByRole('button',{name:'タブ管理',exact:true}).click();
  await check(292);
  await aside.evaluate(e=>e.style.width='310px');
  await check(310);
  await p.setViewportSize({width:590,height:720});await check(230);
  await p.setViewportSize({width:960,height:720});await check(310);
  await expect(handle).toHaveAttribute('aria-valuenow','310');
  await handle.press('ArrowRight');await check(320);
  const options=await f.context.newPage();
  await options.goto(await (await f.worker()).evaluate(()=>chrome.runtime.getURL('options.html')));
  const save=async()=>{
   await options.locator('#save-settings').click();
   await expect(options.locator('#status')).toContainText('設定を保存しました');
   await p.bringToFront();
  };
  await expect(options.locator('#sidebar-width')).toHaveValue('320');
  await expect(options.locator('#native-sidebar-width')).not.toBeChecked();
  await options.locator('#sidebar-locked').check();await save();
  await expect(handle).toHaveAttribute('aria-disabled','true');
  await aside.evaluate(e=>e.style.width='284px');await check(320);
  await options.bringToFront();
  await options.locator('#sidebar-locked').uncheck();
  await options.locator('#native-sidebar-width').check();await save();await check(284);
  await options.bringToFront();await options.locator('#sidebar-locked').check();await save();
  await expect(handle).toHaveAttribute('aria-disabled','true');
  await aside.evaluate(e=>e.style.width='298px');await check(284);
  await options.bringToFront();await options.locator('#sidebar-locked').uncheck();await save();
  await check(298);
  await aside.evaluate(e=>{const next=e.cloneNode(true);next.style.width='284px';e.replaceWith(next);});
  await check(284);
  await p.setViewportSize({width:960,height:262});
  await menu.getByRole('button',{name:'グループを保存',exact:true}).click();
  const cancel=menu.getByRole('button',{name:'キャンセル',exact:true});
  await cancel.scrollIntoViewIfNeeded();
  expect(await cancel.evaluate(e=>{
   const r=e.getBoundingClientRect();
   return r.bottom<=innerHeight&&r.top>=0&&e.getRootNode().elementFromPoint(r.x+10,r.y+10)===e;
  })).toBe(true);
  await cancel.click();await expect(cancel).toBeHidden();
  await menu.getByRole('button',{name:'メニューを閉じる'}).click();
  await p.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true}).click();
  await expect(aside).toHaveCSS('width','284px');
  await expect(frame.locator('#prompt-textarea')).toHaveText('retain width draft');
 }finally{await f.close();}
});

// Site-owned menus opened near the bottom, directly in a scroll clip or
// positioned by a transform on a portal. Check actual hits over the iframe.
for(const portal of [false,true])test(`NATIVE-SIDEBAR-${portal?'002':'001'} bottom ${portal?'profile portal':'conversation menu'} stays reachable over the board`,async({},info)=>{
 const f=await fixture(info);
 try{
  const p=f.page;
  await p.setViewportSize({width:860,height:410});await split(p);
  await p.evaluate(portal=>{
   const side=document.querySelector('aside');
   const row=document.createElement('div');
   row.style.cssText='position:absolute;bottom:0;right:8px;overflow:hidden;height:60px';
   const trigger=document.createElement('button');trigger.id='bottom-trigger';trigger.textContent=portal?'Profile':'…';
   trigger.setAttribute('aria-haspopup','menu');row.append(trigger);side.append(row);
   trigger.onclick=()=>{
    const menu=document.createElement('div');menu.setAttribute('role','menu');menu.id='bottom-actions';
    menu.style.cssText='background:white;width:212px;max-height:600px';
    const x=side.getBoundingClientRect().right-20;
    if(portal){
     const wrap=document.createElement('div');wrap.setAttribute('data-radix-popper-content-wrapper','');
     wrap.style.cssText='position:fixed;left:0;top:0;transform:translate('+x+'px,354px);z-index:2';
     wrap.append(menu);document.body.append(wrap);
    }else{
     menu.style.cssText+=';position:absolute;left:75%;top:4px';row.append(menu);
    }
    for(let i=1;i<=6;i++){
     const item=document.createElement('button');item.setAttribute('role','menuitem');item.textContent='Action '+i;
     item.style.cssText='display:block;width:100%;height:42px;margin:0';
     item.onclick=()=>{trigger.textContent=item.textContent;menu.hidden=true;};
     menu.append(item);
    }
   };
  },portal);
  const trigger=p.locator('#bottom-trigger'),menu=p.locator('#bottom-actions');
  await trigger.click();await expect(menu).toBeVisible();
  const fits=()=>expect.poll(()=>menu.evaluate(e=>{
   const r=e.getBoundingClientRect();
   return {inside:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,height:r.height};
  })).toEqual({inside:true,height:252});
  const hit=()=>expect.poll(()=>menu.evaluate(e=>{
   const item=e.lastElementChild,r=item.getBoundingClientRect(),x=r.right-12,y=r.bottom-10;
   const board=document.querySelector('#cgww-host').shadowRoot.querySelector('.board').getBoundingClientRect();
   return x>board.left&&document.elementFromPoint(x,y)===item;
  })).toBe(true);
  await fits();await hit();
  await p.setViewportSize({width:860,height:182});
  await expect.poll(()=>menu.evaluate(e=>{
   const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&e.clientHeight>80&&e.scrollHeight>e.clientHeight;
  })).toBe(true);
  await menu.evaluate(e=>e.scrollTop=e.scrollHeight);await hit();
  await menu.getByRole('menuitem',{name:'Action 6'}).click();
  await expect(trigger).toHaveText('Action 6');
  await expect(p.locator('[data-cgww-native-menu-layer],[data-cgww-native-menu-fit]')).toHaveCount(0);
  await expect(menu).toHaveCSS('max-height','600px');
 }finally{await f.close();}
});

test('NATIVE-SIDEBAR-003 an isolated app shell cannot put sidebar commands behind the split pane',async({},info)=>{
 const f=await fixture(info);
 try{
  const p=f.page;
  await p.evaluate(()=>{
   const shell=document.createElement('div');shell.id='site-shell';
   shell.style.cssText='position:relative;isolation:isolate;z-index:1';
   const side=document.querySelector('aside');
   document.body.prepend(shell);shell.append(side,document.querySelector('main'));
   const trigger=document.querySelector('#profile-open');
   trigger.onclick=()=>{
    const menu=document.createElement('div');menu.id='profile-menu';menu.setAttribute('role','menu');
    menu.style.cssText='position:fixed;left:420px;bottom:10px;translate:-12px 0;background:white;width:200px';
    const item=document.createElement('button');item.textContent='Profile settings';item.setAttribute('role','menuitem');
    item.style.cssText='height:42px;margin:0;width:100%';
    const spacer=document.createElement('div');spacer.style.height='260px';
    menu.append(spacer,item);side.append(menu);
    item.onclick=()=>{menu.remove();trigger.textContent='Settings selected';};
   };
  });
  await split(p);
  const trigger=p.locator('#profile-open'),shell=p.locator('#site-shell');
  await trigger.click();
  const item=p.getByRole('menuitem',{name:'Profile settings'});
  const hit=()=>expect.poll(()=>item.evaluate(e=>{
   const r=e.getBoundingClientRect();
   return document.elementFromPoint(r.left+20,r.bottom-12)===e;
  })).toBe(true);
  await hit();
  await p.setViewportSize({width:800,height:220});
  const menu=p.locator('#profile-menu');
  await expect.poll(()=>menu.evaluate(e=>{
   const r=e.getBoundingClientRect();return r.left===408&&r.top>=0&&r.bottom<=innerHeight&&e.clientHeight>100;
  })).toBe(true);
  await menu.evaluate(e=>e.scrollTop=e.scrollHeight);await hit();
  await item.click();await expect(trigger).toHaveText('Settings selected');
  await expect(shell).toHaveCSS('isolation','isolate');await expect(shell).toHaveCSS('z-index','1');
 }finally{await f.close();}
});

test('NATIVE-SIDEBAR-004 a nested submenu accounts for its parent moving up',async({},info)=>{
 const f=await fixture(info);
 try{
  const p=f.page;await split(p);
  await p.setViewportSize({width:860,height:420});
  await p.evaluate(()=>{
   const trigger=document.querySelector('#profile-open');
   trigger.onclick=()=>{
    const parent=document.createElement('div'),child=document.createElement('div');
    parent.setAttribute('role','menu');child.setAttribute('role','menu');
    parent.style.cssText='position:fixed;left:230px;top:380px;width:180px;height:288px;background:white';
    child.style.cssText='position:absolute;left:100%;top:10px;width:190px;height:206px;background:white';
    const action=document.createElement('button');action.textContent='Move to project';action.setAttribute('role','menuitem');
    action.onclick=()=>{parent.remove();trigger.textContent='Moved';};
    child.append(action);parent.append(child);document.querySelector('aside').append(parent);
   };
  });
  const trigger=p.locator('#profile-open');await trigger.click();
  const action=p.getByRole('menuitem',{name:'Move to project'});
  await expect.poll(()=>action.evaluate(e=>{
   const r=e.getBoundingClientRect(),sub=e.parentElement.getBoundingClientRect();
   return sub.top>=0&&sub.bottom<=innerHeight&&document.elementFromPoint(r.left+20,r.top+10)===e;
  })).toBe(true);
  await action.click();await expect(trigger).toHaveText('Moved');
 }finally{await f.close();}
});
