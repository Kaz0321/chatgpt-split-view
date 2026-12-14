const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..', 'extension');
function makeRuntime() {
  let callback;
  const opened = [];
  const sandbox = {
    URL,
    chrome: {
      runtime: { getURL:page=>'chrome-extension://test/'+page, onMessage: { addListener(fn) { callback = fn; } } },
      tabs: { async create(params) { opened.push(params); return { id: 7 }; } }
    }
  };
  sandbox.globalThis = sandbox;
  const context = vm.createContext(sandbox);
  sandbox.importScripts = (name) => vm.runInContext(fs.readFileSync(path.join(ROOT, name), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8'), context);
  return { opened, invoke(message, sender) {
    return new Promise((resolve) => callback(message, sender, resolve));
  } };
}
const sender = { tab: { id: 10, windowId: 21 }, frameId: 0, url: 'https://chatgpt.com/c/abcdefgh' };
test('external-open command creates TAB in original browser window', async () => {
  const r = makeRuntime();
  const result = await r.invoke({ type: 'CGWW_OPEN_IN_TAB', url: 'https://chatgpt.com/local/abcdefgh?hostId=local' }, sender);
  assert.equal(result.ok, true);
  assert.equal(r.opened.length, 1);
  assert.equal(r.opened[0].windowId, 21);
  assert.equal(r.opened[0].url, 'https://chatgpt.com/local/abcdefgh?hostId=local');
  assert.equal(r.opened[0].openerTabId, 10);
});
test('invalid URL, external initiator and iframe initiator cannot create tabs', async () => {
  const r = makeRuntime();
  for (const [url, from] of [
    ['https://evil.test/c/abcdefgh', sender],
    ['https://chatgpt.com/c/abcdefgh', {...sender, frameId: 3}],
    ['https://chatgpt.com/c/abcdefgh', {...sender, url: 'https://evil.test/'}],
  ]) {
    const response = await r.invoke({ type: 'CGWW_OPEN_IN_TAB', url }, from);
    assert.equal(response.ok, false);
  }
  assert.equal(r.opened.length, 0);
});

test('top ChatGPT tab can open extension options without creating a conversation tab',async()=>{const r=makeRuntime();const result=await r.invoke({type:'CGWW_OPEN_OPTIONS'},sender);assert.equal(result.ok,true);assert.equal(r.opened.length,1);assert.deepEqual({...r.opened[0]},{url:'chrome-extension://test/options.html',windowId:21,active:true});});
test('iframe initiator cannot open extension options',async()=>{const r=makeRuntime();const result=await r.invoke({type:'CGWW_OPEN_OPTIONS'},{...sender,frameId:7});assert.equal(result.ok,false);assert.equal(r.opened.length,0);});

test('main sidebar reads only the sending window and cleans up closed windows',async()=>{
  const events={},lookups=[],removed=[],refreshes=[];
  const listen=key=>({addListener(fn){events[key]=fn;}});
  const chrome={
    runtime:{id:'test',onMessage:listen('message')},
    storage:{session:{
      async get(key){lookups.push(key);return {[key]:'hide'};},
      async remove(key){removed.push(key);}
    },onChanged:listen('storage')},
    tabs:{onAttached:listen('attached'),async query({windowId}){assert.equal(windowId,21);return [{id:10}];},
      async sendMessage(id,message,options){refreshes.push([id,message.type,options.frameId]);}},
    windows:{onRemoved:listen('removed')}
  };
  const context=vm.createContext({chrome,URL});
  context.importScripts=name=>vm.runInContext(fs.readFileSync(path.join(ROOT,name),'utf8'),context);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'background.js'),'utf8'),context);
  const read=overrides=>new Promise(resolve=>events.message({type:'CGWW_MAIN_SIDEBAR',windowId:777},{...sender,id:'test',...overrides},resolve));
  for(const invalid of [{id:'other'},{frameId:1},{url:'https://other.example/'},{tab:{windowId:-1}}])
    assert.equal((await read(invalid)).ok,false);
  assert.equal((await read({})).mode,'hide');
  assert.deepEqual(lookups,['cgww.mainSidebar.21']);
  events.storage({'cgww.mainSidebar.21':{}},'local');
  events.storage({other:{}},'session');
  assert.deepEqual(refreshes,[]);
  events.storage({'cgww.mainSidebar.21':{}},'session');
  await new Promise(resolve=>setImmediate(resolve));
  events.attached(55);
  assert.deepEqual(refreshes,[[10,'CGWW_REFRESH_MAIN_SIDEBAR',0],[55,'CGWW_REFRESH_MAIN_SIDEBAR',0]]);
  await events.removed(21);
  assert.deepEqual(removed,['cgww.mainSidebar.21']);
});
