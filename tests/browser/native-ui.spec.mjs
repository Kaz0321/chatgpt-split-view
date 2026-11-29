import {expect} from '@playwright/test';
import {test} from './harness.mjs';
import {fixture,split} from './harness.mjs';

async function browserHistory(f,ui,direction,id){
 // Chromium's Back/Forward history includes iframe entries. Playwright goBack
 // waits for a main-document navigation even when only the iframe traverses.
 // Issue the browser history command directly, then require the visible route.
 const session=await f.context.newCDPSession(f.page);
 try{
  const {entries,currentIndex}=await session.send('Page.getNavigationHistory');
  const entry=entries[currentIndex+direction];expect(entry,'Browser history destination exists').toBeTruthy();
  await session.send('Page.navigateToHistoryEntry',{entryId:entry.id});
  await expect(ui.locator('#route-title')).toBeVisible();
  await expect(ui.locator('#route-title')).toHaveAttribute('data-chat-id',id);
 }finally{await session.detach();}
}

// Every scenario runs the SAME native action and oracle in all three modes.
// No force clicks, programmatic click dispatch or extension-state success oracles.
const scenarios=[
 ['RENAME',async({f,ui})=>{
  await ui.locator('#prompt-textarea').fill('Keep rename draft');
  await ui.locator('#header-menu').click();await ui.locator('#native-rename').click();await ui.locator('#rename-input').fill('Native matrix title');await ui.getByRole('button',{name:'保存',exact:true}).click();
  await expect.poll(()=>f.siteState().chats.fixture001.title).toBe('Native matrix title');
  expect(f.siteState().chats.fixture002.title).toBe('Fixture Beta');await expect(ui.locator('#prompt-textarea')).toHaveText('Keep rename draft');
 }],
 ['BRANCH',async({f,ui})=>{
  await ui.locator('#message-menu-1').click();await ui.locator('#native-branch').click();
  await expect.poll(()=>f.siteState().events.filter(e=>e.type==='branch').length).toBe(1);
  expect(f.siteState().chats.branch0001).toMatchObject({parentId:'fixture001',messages:['Alpha question','Alpha answer']});
 }],
 ['TAB-FOCUS',async({ui})=>{
  await ui.locator('#prompt-textarea').click();await ui.locator('#prompt-textarea').press('Tab');await expect(ui.locator('#native-send')).toBeFocused();
  await ui.locator('#native-send').press('Shift+Tab');await expect(ui.locator('#prompt-textarea')).toBeFocused();
 }],
 ['BACK-FORWARD',async({f,ui})=>{
  // Navigate inside the currently displayed native document; browser history is shared with its iframe.
  await ui.locator('#native-related').click();
  await expect(ui.locator('#route-title')).toHaveAttribute('data-chat-id','fixture002');
  await browserHistory(f,ui,-1,'fixture001');
  await browserHistory(f,ui,1,'fixture002');
 }],
 ['NEW-CHAT',async({f,visible})=>{
  await f.page.locator('#native-new').click();await expect(visible().locator('#route-title')).toHaveText('新しいチャット');
  await expect(visible().locator('#prompt-textarea')).toBeEditable();
 }],
 ['SEARCH-CANCEL',async({f,ui})=>{
  await ui.locator('#prompt-textarea').fill('Keep this unsent input');
  await f.page.locator('#native-search').click();await f.page.locator('#native-query').fill('Beta');
  await expect(f.page.locator('#native-results a')).toHaveText(['Fixture Beta']);
  await f.page.locator('#native-query').press('Escape');
  await expect(f.page.getByRole('dialog')).toHaveCount(0);
  await expect(f.page.locator('#native-search')).toBeFocused();
  await expect(ui.locator('#prompt-textarea')).toHaveText('Keep this unsent input');
 }],
 ['SEARCH-SELECT',async({f,visible})=>{
  await f.page.locator('#native-search').click();await f.page.locator('#native-query').fill('Beta');
  await f.page.locator('#native-results a').click();
  await expect(visible().locator('#route-title')).toHaveAttribute('data-chat-id','fixture002');
  await expect(visible().locator('#transcript')).toContainText('Unrelated beta message');
 }],
 ['KEYBOARD-MENU',async({ui})=>{
  await ui.locator('#header-menu').focus();await ui.locator('#header-menu').press('Enter');
  await expect(ui.locator('#native-menu')).toBeVisible();
  await ui.locator('#native-rename').press('Enter');
  await expect(ui.locator('#rename-input')).toBeFocused();
  await ui.locator('#rename-input').press('Escape');await expect(ui.getByRole('dialog')).toHaveCount(0);
 }],
 ['SETTINGS',async({f})=>{
  await f.page.locator('#native-settings').click();await f.page.locator('#theme-dark').click();
  await expect.poll(()=>f.siteState().preferences.theme).toBe('dark');
  await f.page.locator('#native-close').click();await expect(f.page.locator('#native-settings')).toBeFocused();
 }],
 ...[['MODEL','model','reasoning'],['TOOL','tool','search']].map(([id,key,value])=>[id,async({f,ui})=>{
  await ui.locator('#prompt-textarea').fill('Choice must keep input');
  await ui.locator('#native-'+key).click();await ui.locator('#'+key+'-'+value).click();
  await expect.poll(()=>f.siteState().preferences[key]).toBe(value);
  await expect(ui.locator('#prompt-textarea')).toHaveText('Choice must keep input');
 }]),
 ...['BUTTON','ENTER'].map(method=>['SEND-'+method,async({f,ui})=>{
  const editor=ui.locator('#prompt-textarea');await editor.fill('Synthetic sent message');
  if(method==='ENTER')await editor.press('Enter');else await ui.locator('#native-send').click();
  await expect.poll(()=>f.siteState().chats.fixture001.messages.at(-1)).toBe('Synthetic sent message');
  expect(f.siteState().events.filter(e=>e.type==='send')).toHaveLength(1);
  expect(f.siteState().chats.fixture002.messages).toEqual(['Unrelated beta message']);
  await expect(ui.locator('#transcript')).toContainText('Synthetic sent message');await expect(editor).toBeEmpty();
 }]),
 ['MULTILINE',async({f,ui})=>{
  const editor=ui.locator('#prompt-textarea');await editor.fill('First');await editor.press('End');await editor.press('Shift+Enter');await editor.press('x');
  await expect(editor).toContainText('x');expect(f.siteState().events.filter(e=>e.type==='send')).toHaveLength(0);
 }],
 ['UPLOAD',async({ui})=>{
  await ui.locator('#native-upload').setInputFiles({name:'synthetic.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic attachment')});
  await expect(ui.locator('#native-file-name')).toHaveText('synthetic.txt');
 }],
 ['EDIT',async({f,ui})=>{
  await ui.locator('#native-edit-0').click();await ui.locator('#native-edit-input').fill('Edited alpha');await ui.locator('#native-edit-save').click();
  await expect.poll(()=>f.siteState().chats.fixture001.messages[0]).toBe('Edited alpha');
  await expect(ui.locator('#transcript')).toContainText('Edited alpha');expect(f.siteState().chats.fixture002.messages[0]).toBe('Unrelated beta message');
 }],
 ['COPY',async({f,ui})=>{
  await f.context.grantPermissions(['clipboard-read','clipboard-write'],{origin:f.origin});
  await ui.locator('#native-copy-1').click();await expect.poll(()=>f.siteState().events.filter(e=>e.type==='copy').length).toBe(1);
  await expect.poll(()=>ui.locator('#native-copy-1').evaluate(()=>navigator.clipboard.readText())).toBe('Alpha answer');
 }],
 ['FEEDBACK',async({f,ui})=>{
  await ui.locator('#native-feedback-1').click();await expect(ui.locator('#native-feedback-1')).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>f.siteState().events.filter(e=>e.type==='feedback')).toEqual([{type:'feedback',id:'fixture001',index:1,value:'positive'}]);
 }],
 ...['share','archive','delete'].map(action=>[action.toUpperCase(),async({f,ui})=>{
  await ui.locator('#header-menu').click();await ui.locator('#native-'+action).click();
  await expect(ui.getByRole('dialog')).toBeVisible();await ui.locator('#confirm-'+action).click();
  await expect.poll(()=>f.siteState().events.filter(e=>e.type===action).length).toBe(1);
  expect(f.siteState().chats.fixture002.title).toBe('Fixture Beta');
  if(action==='delete')expect(f.siteState().chats.fixture001).toBeUndefined();
  if(action==='archive')expect(f.siteState().chats.fixture001.archived).toBe(true);
 }]),
 ...[['GPTS','gpts','GPT を探す'],['LIBRARY','library','ライブラリ']].map(([id,path,title])=>[id,async({f})=>{
  await f.page.locator('#native-'+path).click();
  // A feature may legitimately use the original view or an extension pane.
  await expect.poll(async()=>{
   for(const frame of f.page.frames()){
    if(frame!==f.page.mainFrame()&&!await (await frame.frameElement()).isVisible())continue;
    const heading=frame.locator('#feature-page');if(await heading.isVisible()&&await heading.textContent()===title)return true;
   }return false;
  },{message:'Feature content must be visible on some user-accessible surface'}).toBe(true);
 }]),
 ['HISTORY',async({f,visible})=>{
  // The native master sidebar remains the public navigation surface in split mode.
  await f.page.locator('#history-fixture002').click();await expect(visible().locator('#route-title')).toHaveAttribute('data-chat-id','fixture002');
  await f.page.locator('#history-fixture001').click();
  await expect.poll(async()=>{
   for(const frame of f.page.frames())if(await frame.locator('#route-title[data-chat-id="fixture001"]').isVisible()&&(frame===f.page.mainFrame()||await(await frame.frameElement()).isVisible()))return true;
   return false;
  }).toBe(true);
 }],
 ['PROJECT',async({f,visible})=>{
  await f.page.locator('#project-g-p-fixture01').click();await expect(visible().locator('#project-resources')).toHaveText('alpha-resource.txt');
  await visible().locator('#project-chat').click();await expect(visible().locator('#route-title')).toHaveAttribute('data-chat-id','fixture001');
 }],
];

for(const mode of ['BASE','OFF','ON'])for(const [name,run] of scenarios){
 test(`NATIVE-${mode}-${name} identical native UI contract (${mode})`,async({},info)=>{
  const f=await fixture(info,{site:'interactions',startPath:'/c/fixture001',extension:mode!=='BASE'});
  try{
   const ui=mode==='ON'?await split(f.page):f.page;
   const visible=()=>mode==='ON'?f.page.locator('#cgww-host .pane').last().frameLocator('iframe'):f.page;
   if(mode==='OFF')await expect(f.page.locator('#cgww-host .pane')).toHaveCount(0);
   await run({f,ui,visible});
  }finally{await f.close();}
 });
}
