import {expect} from '@playwright/test';
import {accountDigest} from '../../scripts/qa/live-safety.mjs';
export const SITE='https://chatgpt.com';
export function checkURL(url){const u=new URL(url);if(u.origin!==SITE)throw Error('SITE_CHANGED: unexpected origin');return u;}
// All ChatGPT selectors are isolated here. Ambiguous/missing controls stop a
// case; an action with unknown outcome is never retried by this adapter.
export class NativeSite{
 constructor(surface,guard=null,recordAction=null){this.surface=surface;this.guard=guard;this.recordAction=recordAction;}
 composer(){return this.surface.locator('#prompt-textarea');}
 async authenticated(){if(await this.surface.getByRole('button',{name:/^(Log in|ログイン)$/}).count())throw Error('AUTH_REQUIRED');if(!await this.composer().isVisible())throw Error('SITE_CHANGED: native composer unavailable');}
 async qaAccount(expected){
  if(await this.surface.getByRole('button',{name:/^(Log in|ログイン)$/}).count())throw Error('AUTH_REQUIRED');
  const opener=this.surface.getByRole('button',{name:/^(Open profile menu|Profile menu|プロフィールメニューを開く|プロフィールメニュー)$/i});
  if(await opener.count()!==1)throw Error('AUTH_REQUIRED: unique QA account menu unavailable');
  await opener.click();
  const menu=this.surface.getByRole('menu').filter({visible:true});
  try{
   if(await menu.count()!==1)throw Error('AUTH_REQUIRED: unique QA account menu unavailable');
   const lines=(await menu.innerText()).split(/\r?\n/).map(value=>value.trim());
   const emails=[...new Set(lines.filter(value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)).map(accountDigest))];
   if(emails.length!==1||emails[0]!==expected)throw Error('AUTH_REQUIRED: dedicated QA account identity did not match');
  }finally{await opener.press('Escape');}
 }
 async input(text){await this.guard?.();await this.composer().fill(text);await expect(this.composer()).toHaveText(text);}
 async send(expected){
  await this.guard?.();
  if(typeof expected!=='string'||!expected.startsWith('SV QA ')||(await this.composer().innerText()).trim()!==expected)throw Error('OUTCOME_UNKNOWN: synthetic draft did not match the intended send');
  await this.guard?.();
  this.recordAction?.('send',expected);
  await this.composer().press('Enter');
 }
 async messages(){return this.surface.locator('[data-message-author-role="user"]').allTextContents();}
 async messageCount(text){return (await this.messages()).filter(v=>v.trim()===text).length;}
 async historyReady(knownMessages){
  if(!Array.isArray(knownMessages)||!knownMessages.length||knownMessages.some(v=>typeof v!=='string'||!v.trim()))throw Error('ENVIRONMENT: known seeded history is required before absence assertions');
  await expect.poll(async()=>{const observed=(await this.messages()).map(v=>v.trim());return knownMessages.every(v=>observed.includes(v.trim()));},{timeout:12000,message:'SITE_CHANGED: seeded native history is not fully visible'}).toBe(true);
 }
 async menu(){await this.guard?.();const button=this.surface.getByRole('button',{name:/^(Chat actions|チャットのアクション|Conversation options)$/});if(await button.count()!==1)throw Error('SITE_CHANGED: unique native chat actions not found');await button.click();return this.surface.getByRole('menu').filter({visible:true});}
 async rename(title){await this.menu();await this.surface.getByRole('menuitem',{name:/^(Rename|名前を変更)$/}).click();const input=this.surface.getByRole('textbox',{name:/^(Chat title|チャットのタイトル)$/});await expect(input).toBeVisible();await input.fill(title);await this.guard?.();this.recordAction?.('rename',title);await input.press('Enter');await expect(input).toBeHidden();}
 async attach(){await this.guard?.();const input=this.surface.locator('input[type="file"]');if(await input.count()!==1)throw Error('SITE_CHANGED: unique file picker unavailable');await input.setInputFiles({name:'sv-qa.txt',mimeType:'text/plain',buffer:Buffer.from('SV QA harmless attachment')});await expect(this.surface.getByText('sv-qa.txt',{exact:true})).toBeVisible();}
 async search(query){const button=this.surface.getByRole('button',{name:/^(Search chats|チャットを検索|チャット検索)$/});if(await button.count()===1)await button.click();else await this.composer().press('Control+k');const dialog=this.surface.getByRole('dialog');await expect(dialog).toBeVisible();const input=dialog.getByRole('textbox');if(await input.count()!==1)throw Error('SITE_CHANGED: unique search field unavailable');await input.fill(query);return {dialog,input};}
 async cancelSearch(search){await search.input.press('Escape');await expect(search.dialog).toBeHidden();}
 async branch(index){await this.guard?.();const messages=this.surface.locator('[data-message-author-role]');const message=messages.nth(index);await expect(message).toBeVisible();const actions=message.getByRole('button',{name:/More|その他|アクション|actions/i});if(await actions.count()!==1)throw Error('SITE_CHANGED: selected-message actions unavailable');await actions.click();await this.guard?.();this.recordAction?.('branch',String(index));await this.surface.getByRole('menuitem',{name:/Branch in new chat|新しいチャットに分岐/}).click();}
}
