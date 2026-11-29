const test=require('node:test'),assert=require('node:assert/strict');
const fixtures={chats:{normal:{url:'https://chatgpt.com/c/qa-normal',title:'QA correct owner'},other:{url:'https://chatgpt.com/c/qa-other',title:'QA wrong owner'}}};
for(const fault of ['auto-post','delayed-history-auto-post','wrong-owner'])test(`LIVE runner rejects ${fault} using independent history and paired ownership`,async()=>{
 const {recipes}=await import('./live/recipes.mjs');const marker='SV QA independent offline probe';let count=0,text='',closed=false;const facts=[];
 const session={windowMode:'app-mode',ui:()=>({input:async v=>{text=v;if(fault.endsWith('auto-post'))count++;},composer:()=>({textContent:async()=>fault==='wrong-owner'?'':text})}),
  split:{saved:async()=>{},recovery:async()=>fault==='wrong-owner'?{count:2,texts:[marker,'unrelated'],owners:[fixtures.chats.other.title,fixtures.chats.normal.title],entries:[{ownerURL:fixtures.chats.other.url,text:marker},{ownerURL:fixtures.chats.normal.url,text:'unrelated'}]}:{count:0,texts:[],owners:[],entries:[]}},
  frameURL:async()=>fixtures.chats.normal.url,independent:async()=>{let loaded=fault!=='delayed-history-auto-post';return {site:{historyReady:async()=>{loaded=true;},messageCount:async()=>loaded?count:0},page:{close:async()=>{}}};},restart:async()=>({ownedProcessExited:true,previousPid:1234,previousProfileId:'p',currentProfileId:'p',previousExtensionId:'e',currentExtensionId:'e'}),close:async()=>{closed=true;}};
 await assert.rejects(recipes['LIVE-UNSENT']({open:async()=>session,fixtures,marker,fact:(check,actual)=>{facts.push({check,actual});assert.equal(actual,true,check);}}),fault.endsWith('auto-post')?/no-send/:/exact-recovery/);assert.equal(closed,true);assert.ok(facts.some(f=>!f.actual));
});
test('LIVE runner always closes owned browser after capture failure and retains lock after close failure',async()=>{
 const {LiveSession}=await import('./live/session.mjs');
 for(const failClose of [false,true]){let closed=false,released=false;const session={profile:{profileId:'synthetic'},recorder:{finish:async()=>{throw Error('injected capture failure');}},context:{close:async()=>{if(failClose)throw Error('injected close failure');closed=true;}},unlock:()=>{released=true;}};
  session.shutdown=LiveSession.prototype.shutdown.bind(session);session.safeToUnlock=LiveSession.prototype.safeToUnlock.bind(session);
  await assert.rejects(LiveSession.prototype.close.call(session),failClose?/close failure/:/capture failure/);assert.equal(closed,!failClose);assert.equal(released,!failClose);
 }
});
test('LIVE branch cannot use ordinary sidebar history as native parent lineage',async()=>{
 const {recipes}=await import('./live/recipes.mjs');let count=1;const original=fixtures.chats.normal.url,copy=fixtures.chats.other.url,marker='SV QA branch',messages=['question','answer','later'];const emptyLineage={filter(){return this;},locator(){return this;},count:async()=>0};
 const session={ui:()=>({input:async()=>{},branch:async()=>{count=2;},composer:()=>({textContent:async()=>marker})}),split:{panes:()=>({count:async()=>count}),frame:()=>({locator:()=>({allTextContents:async()=>messages})})},frameURL:async(n=0)=>n===0?original:copy,independent:async()=>({page:{locator:s=>s==='[data-message-author-role]'?{allTextContents:async()=>messages.slice(0,2)}:{count:async()=>1,isVisible:async()=>true},getByRole:()=>emptyLineage,close:async()=>{}}}),close:async()=>{}};
 await assert.rejects(recipes['LIVE-BRANCH']({open:async()=>session,fixtures,marker,fact:(key,actual)=>assert.equal(actual,true,key)}),/native parent lineage/);
});
