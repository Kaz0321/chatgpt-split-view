const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const D=require('../../extension/drafts.js');
const P=require('../../extension/persistence.js'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {restoreAmbiguous,copyCandidate}=require('./ambiguous-recovery.cjs');
async function diskAtExit(point){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cgww-ambiguity-')),file=path.join(dir,'store.json');
 const now=Date.now;Date.now=()=>1800000000000;
 try{
  let session={},serial=0,saves=0;
  const local={async get(key){const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};return key===null?data:{[key]:data[key]};},async set(value){const previous=await this.get(null);fs.writeFileSync(file,JSON.stringify({...previous,...value}));saves++;}};
  const store=P.create({local,session:{async get(k){return {[k]:session[k]};},async set(v){Object.assign(session,v);}}},()=>`fixture-${++serial}`);
  const claim=await store.handle({action:'load'},1);
  const pane={id:'a',url:'https://chatgpt.com/c/synthetic001',visible:true},el={tagName:'TEXTAREA',value:''},events={};
  const doc={querySelector:()=>el,addEventListener:(n,f)=>events[n]=f,removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}}};
  let pending;const recovery=D.connect(doc,pane,()=>{pending=store.handle({action:'save',id:claim.id,token:claim.token,sequence:1,snapshot:{panes:[pane]}},1);});
  el.value='synthetic ambiguous text';events.input({target:el});await pending;
  // External test oracle: acknowledgement is NOT supplied to production code.
  const oracle={sent:point!=='before-send'};
  if(point==='after-send-before-observation')el.value='';
  // No input, observer, pagehide or save completion occurs after the oracle step.
  const bytes=fs.readFileSync(file),digest=crypto.createHash('sha256').update(bytes).digest('hex');
  recovery.dispose();return {bytes,digest,saves,oracle,pane:JSON.parse(bytes)[P.PREFIX+claim.id].panes[0]};
 }finally{Date.now=now;assert.equal(path.dirname(dir),path.resolve(os.tmpdir()));assert(path.basename(dir).startsWith('cgww-ambiguity-'));fs.rmSync(dir,{recursive:true,force:true});}
}
test('before send and acknowledged send before clear/save yield byte-identical durable snapshots',async()=>{
 const before=await diskAtExit('before-send'),after=await diskAtExit('after-send-before-clear'),cleared=await diskAtExit('after-send-before-observation');
 assert.equal(before.oracle.sent,false);assert.equal(after.oracle.sent,true);assert.equal(cleared.oracle.sent,true);
 assert.equal(before.saves,1);assert.equal(after.saves,1);assert.equal(cleared.saves,1);
 assert(before.bytes.equals(after.bytes));assert(before.bytes.equals(cleared.bytes));
 console.log(JSON.stringify({pair:'before/after acknowledged synthetic send',identical:true,sha256:before.digest,writes:1}));
 for(const result of [before,after,cleared]){
  const proposed=restoreAmbiguous({}, {owner:'workspace:fixture',paneId:result.pane.id,draft:result.pane.draft});
  assert.equal(proposed.autoInsert,null);const keys=Object.keys(proposed.state.candidates);assert.equal(keys.length,1);
  assert.equal(copyCandidate(proposed.state,keys[0]),'synthetic ambiguous text');
 }
});
test('second startup and repeated old-group import have stable candidate counts and bytes',()=>{
 const source={owner:'group:old',paneId:'a',draft:'sent or unsent unknown',backups:['sent or unsent unknown']};
 const first=restoreAmbiguous({},source);let state=JSON.parse(JSON.stringify(first.state));
 for(let i=0;i<4;i++)state=restoreAmbiguous(state,source).state;
 assert.equal(Object.keys(state.candidates).length,1);assert.deepEqual(state,first.state);
 const key=Object.keys(state.candidates)[0];copyCandidate(state,key);assert.deepEqual(state,first.state);
});
test('same text in another pane, new-chat pane and separate workspace is never merged',()=>{
 let state={};
 for(const [owner,paneId] of [['workspace:x','a'],['workspace:x','b'],['workspace:x','fresh-1'],['workspace:x','fresh-2'],['workspace:y','a']]){
  state=restoreAmbiguous(state,{owner,paneId,draft:'same text',url:'https://chatgpt.com/'}).state;
 }
 assert.equal(Object.keys(state.candidates).length,5);
 for(const key of Object.keys(state.candidates))assert.equal(copyCandidate(state,key),'same text');
});
test('current-document new edit and native unsent composer stay untouched by old recovery',()=>{
 const live={id:'a',document:'current',text:'new actually unsent text',attachment:{synthetic:true}};
 const before=structuredClone(live);
 const result=restoreAmbiguous({live},{owner:'group:old',paneId:'a',draft:'old ambiguous text'});
 assert.deepEqual(result.state.live,before);assert.deepEqual(live,before);assert.equal(result.autoInsert,null);
});
test('manual edits back to identical wording remain live; fresh persisted draft is ambiguous next epoch',()=>{
 const live={text:'same text',document:'current'},source={owner:'workspace:x',paneId:'a',draft:'same text'};
 const result=restoreAmbiguous({live},source);assert.equal(result.state.live.text,'same text');
 // A timestamp/current-document label cannot prove unsent after a later restart.
 const next=restoreAmbiguous(JSON.parse(JSON.stringify(result.state)),source);
 assert.equal(next.autoInsert,null);assert.equal(Object.keys(next.state.candidates).length,1);
});
test('atomic proposal preserves source on failed persistence and retries without duplication',()=>{
 const source={owner:'group:old',paneId:'a',draft:'must preserve'},original=structuredClone(source),durable={};
 const proposed=restoreAmbiguous(durable,source);assert.deepEqual(durable,{});assert.deepEqual(source,original);
 const retry=restoreAmbiguous(durable,source);assert.deepEqual(retry,proposed);
 const committed=JSON.parse(JSON.stringify(retry.state));assert.deepEqual(restoreAmbiguous(committed,source).state,committed);
});
test('unstable owner identity is rejected rather than falling back to text or root URL',()=>{
 assert.throws(()=>restoreAmbiguous({}, {draft:'keep'}),/Stable source/);
});
