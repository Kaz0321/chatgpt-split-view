import {expect} from '@playwright/test';
export class SplitView{
 constructor(page){this.page=page;}
 panes(){return this.page.locator('#cgww-host .pane');}
 pane(n=0){return this.panes().nth(n);}
 frame(n=0){return this.pane(n).frameLocator('iframe');}
 async on(){const start=this.page.getByRole('button',{name:/^メインチャット表示中。分割表示(を開始|に戻る)$/});if(await start.isVisible())await start.click();await expect(this.panes().first()).toBeVisible();}
 async off(){const button=this.page.getByRole('button',{name:'メインチャット（元画面）を表示',exact:true});if(await button.isVisible())await button.click();}
 async saved(){await this.page.getByRole('button',{name:/未保存・再試行|保存中/}).waitFor({state:'hidden'});}
 async management(){const dialog=this.page.getByRole('dialog',{name:'タブ管理',exact:true});if(!await dialog.isVisible())await this.page.getByRole('button',{name:'タブ管理',exact:true}).click();return dialog;}
 async recovery(){const menu=await this.management();const rows=menu.locator('.tab-row'),entries=[];for(let r=0;r<await rows.count();r++){
  const row=rows.nth(r),details=row.locator('details.draft-recovery');if(!await details.count())continue;
  const owner=await row.locator('.parked-title').textContent();
  // Selecting the row is a public UI operation; identify its actual native
  // frame URL instead of inferring ownership from an option's ordinal label.
  await row.locator('.parked-title').click();const active=this.page.locator('#cgww-host .pane.active iframe');const element=await active.elementHandle();const ownerURL=(await element.contentFrame()).url();
  const current=menu.locator('.tab-row').filter({has:this.page.locator('.parked-title',{hasText:owner})}).locator('details.draft-recovery');if(await current.count()!==1)throw Error('SITE_CHANGED: duplicate recovery owner title');
  if(await current.getAttribute('open')===null)await current.locator('summary').click();const select=current.locator('select');for(let i=0;i<await select.locator('option').count();i++){await select.selectOption({index:i});entries.push({owner,ownerURL,text:await current.locator('textarea').inputValue()});}
 }return {count:entries.length,texts:entries.map(e=>e.text),owners:entries.map(e=>e.owner),entries};}
 async saveGroup(name){const menu=await this.management();await menu.getByRole('button',{name:'グループを保存',exact:true}).click();await menu.getByRole('textbox',{name:'タブグループ名',exact:true}).fill(name);await menu.getByRole('button',{name:'名前を付けて保存',exact:true}).click();await expect(menu.getByRole('button',{name:new RegExp(name)})).toBeVisible();}
 async restoreGroup(name){const menu=await this.management();this.page.once('dialog',dialog=>dialog.accept());await menu.getByRole('button',{name:new RegExp(name)}).click();await this.saved();}
 async snapshot(){const panes=this.panes(),result=[];for(let index=0;index<await panes.count();index++){const pane=panes.nth(index),handle=await pane.locator('iframe').elementHandle(),frame=await handle?.contentFrame();if(!frame)throw Error('SITE_CHANGED: current pane document unavailable');const state=await pane.evaluate(p=>({title:p.querySelector('.pane-title')?.value,order:p.dataset.visualOrder,folded:p.classList.contains('folded'),width:p.getBoundingClientRect().width}));if(!Number.isFinite(Number(state.order)))throw Error('SITE_CHANGED: visual order unavailable');result.push({...state,domIndex:index,url:frame.url()});}return result.sort((a,b)=>Number(a.order)-Number(b.order));}
 async displaySettings(){const menu=await this.management();const details=menu.locator('details.display-settings');if(await details.getAttribute('open')===null)await details.locator('summary').click();return menu;}
 async settings(){const menu=await this.displaySettings();return {equalize:await menu.getByRole('checkbox',{name:'列を等分',exact:true}).isChecked(),width:await menu.getByRole('spinbutton',{name:'全列幅 (px)',exact:true}).inputValue(),sidebarWidth:await menu.getByRole('spinbutton',{name:'左一覧幅 (px)',exact:true}).inputValue(),sidebarLocked:await menu.getByRole('button',{name:'左一覧幅のロック',exact:true}).getAttribute('aria-pressed')};}
 async distinctiveSettings(){const menu=await this.displaySettings();await menu.getByRole('checkbox',{name:'列を等分',exact:true}).uncheck();const existingLock=menu.getByRole('button',{name:'左一覧幅のロック',exact:true});if(await existingLock.getAttribute('aria-pressed')==='true')await existingLock.click();await menu.getByRole('spinbutton',{name:'全列幅 (px)',exact:true}).fill('611');await menu.locator('button[title="全列の幅を変更"]').click();await menu.getByRole('spinbutton',{name:'左一覧幅 (px)',exact:true}).fill('293');await menu.locator('button[title="左一覧幅を適用"]').click();await menu.getByRole('checkbox',{name:'列を等分',exact:true}).check();const lock=menu.getByRole('button',{name:'左一覧幅のロック',exact:true});if(await lock.getAttribute('aria-pressed')!=='true')await lock.click();const settings=await this.settings();expect(settings).toEqual({equalize:true,width:'611',sidebarWidth:'293',sidebarLocked:'true'});await this.saved();return settings;}
 async fold(n=0){await this.pane(n).getByRole('button',{name:'この列を折りたたむ',exact:true}).click();}
 async unfold(n=0){await this.pane(n).getByRole('button',{name:'この列を復元',exact:true}).click();}
 async menu(n=0){await this.pane(n).getByRole('button',{name:'ChatGPTの会話メニューを開く',exact:true}).click();await expect(this.frame(n).getByRole('menu')).toBeVisible();}
}
