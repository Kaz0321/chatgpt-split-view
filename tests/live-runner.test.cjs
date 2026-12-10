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

test('LIVE options fail before selection and an arbitrary reconciliation cannot replay an incomplete case', async () => {
 const {selectLiveCases,refuseUnresolvedLive}=await import('../scripts/qa/live-safety.mjs');
 const {obligations}=await import('../scripts/qa/live-contract.mjs');
 assert.equal(selectLiveCases([],obligations).length,13);
 for(const args of [['--case'],['--case','constructor'],['--case','LIVE-NATIVE','--case','LIVE-UNSENT'],['--chrome-compat']]){
  assert.throws(()=>selectLiveCases(args,obligations),/ENVIRONMENT/);
 }
 assert.deepEqual(selectLiveCases(['--chrome-compat','--case','LIVE-NATIVE'],obligations),['LIVE-NATIVE']);
 assert.throws(()=>refuseUnresolvedLive({lastRun:{status:'INCOMPLETE'},resumeResolution:true}),/OUTCOME_UNKNOWN/);
 assert.throws(()=>refuseUnresolvedLive({seedPending:{action:'send'}}),/OUTCOME_UNKNOWN/);
});

test('LIVE account lock is exclusive across independent worktree callers',async()=>{
 const {accountDigest,lockLiveAccount}=await import('../scripts/qa/live-safety.mjs');
 const {randomUUID}=require('node:crypto');
 const hash=accountDigest(randomUUID()+'@example.invalid');
 const release=lockLiveAccount(hash,{worktree:'one'});
 try{assert.throws(()=>lockLiveAccount(hash,{worktree:'two'}),{code:'RUN_LOCKED'});}
 finally{release();}
 lockLiveAccount(hash,{worktree:'two'})();
});

test('ambiguous LIVE send requires the exact endpoint, frame, conversation and synthetic marker', async()=>{
 const {matchesAmbiguousSend}=await import('../scripts/qa/live-safety.mjs');
 const target='https://chatgpt.com/c/example',marker='SV QA run and case';
 const frame={url:()=>target};
 const request={url:()=> 'https://chatgpt.com/backend-api/conversation', method:()=> 'POST',
  frame:()=>frame,postDataJSON:()=>({conversation_id:'example',messages:[{author:{role:'user'},content:{parts:[marker]}}]})};
 const scope={frame,target,marker};
 assert.equal(matchesAmbiguousSend(request,scope),true);
 for(const override of [
  {url:()=> 'https://example.invalid/backend-api/conversation'},
  {frame:()=>({...frame})}, {method:()=> 'GET'},
  {postDataJSON:()=>({...request.postDataJSON(),conversation_id:'other'})},
  {postDataJSON:()=>({...request.postDataJSON(),messages:[{author:{role:'user'},content:{parts:['other']}}]})},
 ]){
  assert.equal(matchesAmbiguousSend({...request,...override},scope),false);
 }
});

test('LIVE rejects unknown option spellings before selecting cases',async()=>{
 const {selectLiveCases}=await import('../scripts/qa/live-safety.mjs');
 assert.throws(()=>selectLiveCases(['--case=LIVE-NATIVE'],{'LIVE-NATIVE':[]}),/ENVIRONMENT/);
});

test('LIVE seed refuses a same-origin conversation without the expected synthetic history',async()=>{
 const {seedFixtures}=await import('./live/seed.mjs');
 const fs=require('node:fs'),path=require('node:path');
 const parent=path.resolve('artifacts');
 fs.mkdirSync(parent,{recursive:true});
 const dir=fs.mkdtempSync(path.join(parent,'seed-owner-negative-'));
 const url='https://chatgpt.com/c/unowned';
 let filled=false;
 const page={url:()=>url,goto:async()=>{},getByRole:()=>({count:async()=>0}),
  locator:()=>({allTextContents:async()=>[],isVisible:async()=>true,fill:async()=>{filled=true;throw Error('unexpected fill');}})};
 const config={syntheticPrefix:'SV QA review',fixturesProgress:{chats:{normal:{url,firstSent:true,complete:true}},projects:[]}};
 try{
  await assert.rejects(seedFixtures({config,page},path.join(dir,'environment.json')),/OUTCOME_UNKNOWN/);
  assert.equal(filled,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('LIVE blocked runner prints a classification without exposing a private config path',()=>{
 const {spawnSync}=require('node:child_process');
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'split-view-live-cli-'));
 try{
  fs.cpSync(path.resolve(__dirname,'../scripts/qa'),path.join(fixture,'scripts','qa'),{recursive:true});
  const privatePath=path.join(fixture,'local-review-private-placeholder');
  const result=spawnSync(process.execPath,['scripts/qa/live.mjs','--config',privatePath],{cwd:fixture,encoding:'utf8'});
  assert.equal(result.status,2);
  assert.match(result.stderr,/^HARNESS_ERROR\s*$/);
  assert.doesNotMatch(result.stderr,/local-review-private-placeholder/);
  const current=JSON.parse(fs.readFileSync(path.join(fixture,'artifacts/live/current.json'),'utf8'));
  assert.equal(current.status,'BLOCKED');
  assert.match(fs.readFileSync(path.join(fixture,path.dirname(current.report),'setup-error.private.txt'),'utf8'),/local-review-private-placeholder/);
 }finally{fs.rmSync(fixture,{recursive:true,force:true});}
});

test('LIVE scope rejects a different profile or case before startup',async()=>{
 const {checkLiveScope}=await import('../scripts/qa/live-safety.mjs');
 const scope={environmentId:'qa',accountHash:'test',origin:'https://chatgpt.com',profileIds:['owned'],caseIds:['LIVE-NATIVE']};
 const config={environmentId:'qa',qaAccountHash:'test',access:{state:'CLEAR',resolution:{scope}}};
 assert.doesNotThrow(()=>checkLiveScope(config,{profileId:'owned'},'LIVE-NATIVE'));
 assert.throws(()=>checkLiveScope(config,{profileId:'other'},'LIVE-NATIVE'),/POLICY_STOP/);
 assert.throws(()=>checkLiveScope(config,{profileId:'owned'},'SEED'),/POLICY_STOP/);
});

test('LIVE pending account activity blocks a different config after closing the first run',async()=>{
 const {accountDigest,lockLiveAccount}=await import('../scripts/qa/live-safety.mjs');
 const {randomUUID}=require('node:crypto');
 const hash=accountDigest(randomUUID()+'@example.invalid');
 const first=lockLiveAccount(hash,{environmentId:'one'});
 try{
  first.begin();
  first();
  assert.throws(()=>lockLiveAccount(hash,{environmentId:'two'}),/OUTCOME_UNKNOWN/);
 }finally{
  // The pending fixture belongs to this test and no external operation occurred.
  first.complete();
  first();
 }
 lockLiveAccount(hash,{environmentId:'three'})();
});

test('scoped LIVE trace preserves completed target actions and rejects capture-only evidence',async()=>{
 const {exportLiveTrace}=await import('./browser/live-trace.mjs');
 const {execFileSync}=require('node:child_process');
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'split-view-live-evidence-'));
 const raw=path.join(dir,'raw.zip'),output=path.join(dir,'trace.zip');
 const target='http://127.0.0.1/owned',marker='trace-marker';
 const scope=[
  {type:'context-options',version:8,options:{private:'drop-context'}},
  {type:'console',text:marker,pageId:'owned',time:10},
  {type:'frame-snapshot',snapshot:{pageId:'owned',isMainFrame:true,frameUrl:target,callId:'capture'}},
  {type:'before',callId:'capture',method:'evaluateExpression',startTime:9},
  {type:'after',callId:'capture',endTime:11},
 ];
 const action=(callId,pageId,frameUrl)=>[
  {type:'frame-snapshot',snapshot:{pageId,isMainFrame:true,frameUrl,callId}},
  {type:'before',callId,method:'fill',startTime:1,params:{value:'omit-'+callId}},
  {type:'after',callId,endTime:2,result:{value:'omit-result'}},
 ];
 const writeRaw=rows=>execFileSync(python,['-c','import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"w"); z.writestr("raw.trace",sys.stdin.read()); z.writestr("raw.network","omit-network"); z.close()',raw],{input:rows.map(row=>JSON.stringify(row)).join('\n')});
 try{
  writeRaw([...scope,...action('other','other',target),...action('wrong-url','owned',target+'/other')]);
  assert.throws(()=>exportLiveTrace(raw,output,marker,target),/EVIDENCE_CAPTURE_FAILED/);
  assert.equal(fs.existsSync(output),false);
  writeRaw([...scope,...action('own','owned',target),...action('other','other',target)]);
  exportLiveTrace(raw,output,marker,target);
  const entries=JSON.parse(execFileSync(python,['-c','import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps(dict(name=z.namelist(),trace=z.read("trace.trace").decode())))', output],{encoding:'utf8'}));
  assert.deepEqual(entries.name,['trace.trace']);
  const rows=entries.trace.trim().split('\n').map(JSON.parse);
  assert.deepEqual(rows.map(row=>row.type),['context-options','before','after']);
  assert.deepEqual(rows.slice(1).map(row=>row.callId),['own','own']);
  assert.doesNotMatch(entries.trace,/omit-|drop-context|trace-marker|\/owned/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
