/* Open only validated chat URLs, in the invoking tab's window. */
importScripts('core.js');
importScripts('persistence.js');
importScripts('windows.js');
let windowStore;
let workspaceStore;
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if(message?.type==='CGWW_MAIN_SIDEBAR')return readMainSidebar(sender,sendResponse);
  if(message?.type==='CGWW_WINDOW'){
    windowStore ||= globalThis.CGWWWindows.create(chrome);
    windowStore.handle(message,sender).then(sendResponse).catch(e=>sendResponse({ok:false,error:e.message}));return true;
  }
  if(message?.type==='CGWW_WORKSPACE'){
    if(!sender?.tab?.id||sender.frameId!==0||!sender.url?.startsWith('https://chatgpt.com/')){sendResponse({ok:false});return;}
    workspaceStore ||= globalThis.CGWWPersistence.create(chrome.storage);
    const host=globalThis.CGWWCore.chatUrl(sender.url)||new URL(sender.url).origin+new URL(sender.url).pathname;
    workspaceStore.handle(message,sender.tab.id,host).then(sendResponse).catch(()=>sendResponse({ok:false,error:'作業状態を保存・読み込みできませんでした。'}));return true;
  }
  if(!['CGWW_OPEN_IN_TAB','CGWW_OPEN_OPTIONS'].includes(message?.type))return;
  if(message.type==='CGWW_OPEN_OPTIONS'){
    if(!sender?.tab?.id||sender.frameId!==0||!sender.url?.startsWith('https://chatgpt.com/')){sendResponse({ok:false});return;}
    // openOptionsPage can reuse a settings tab in another Chrome window.
    chrome.tabs.create({url:chrome.runtime.getURL('options.html'),windowId:sender.tab.windowId,active:true}).then(()=>sendResponse({ok:true})).catch(()=>sendResponse({ok:false}));return true;
  }
  const url = globalThis.CGWWCore.paneUrl(message.url);
  if (!url || !sender?.tab?.id || sender.frameId !== 0 ||
      !sender.url?.startsWith('https://chatgpt.com/')) {
    sendResponse({ ok: false });
    return;
  }
  chrome.tabs.create({ url, active: true, windowId: sender.tab.windowId, openerTabId: sender.tab.id })
    .then(() => sendResponse({ ok: true }))
    .catch(() => sendResponse({ ok: false }));
  return true;
});
chrome.tabs.onRemoved?.addListener(tabId=>{workspaceStore ||= globalThis.CGWWPersistence.create(chrome.storage);workspaceStore.release(tabId).catch(()=>{});});

// The browser owns window identity. Never accept a window ID from a content script.
const sidebarPrefix='cgww.mainSidebar.';
function readMainSidebar(sender,reply){
  const id=sender.tab?.windowId;
  if(sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.url?.startsWith('https://chatgpt.com/')||
     !Number.isInteger(id)||id<0){reply({ok:false});return;}
  const key=sidebarPrefix+id;
  chrome.storage.session.get(key).then(values=>reply({ok:true,mode:values[key]||'default'}),()=>reply({ok:false}));
  return true;
}
function refreshMainSidebar(tabId){
  // Most tabs have no Split View content script.
  chrome.tabs.sendMessage(tabId,{type:'CGWW_REFRESH_MAIN_SIDEBAR'},{frameId:0}).catch(()=>{});
}
chrome.storage?.onChanged?.addListener((changes,area)=>{
  if(area!=='session')return;
  for(const key of Object.keys(changes)){
    if(!key.startsWith(sidebarPrefix))continue;
    const windowId=Number(key.slice(sidebarPrefix.length));
    if(!Number.isInteger(windowId)||windowId<0)continue;
    chrome.tabs.query({windowId}).then(tabs=>{
      for(const tab of tabs)if(Number.isInteger(tab.id))refreshMainSidebar(tab.id);
    }).catch(()=>{}); // Window already closed.
  }
});
chrome.tabs.onAttached?.addListener(tabId=>refreshMainSidebar(tabId));
chrome.windows?.onRemoved?.addListener(id=>chrome.storage.session.remove(sidebarPrefix+id));
