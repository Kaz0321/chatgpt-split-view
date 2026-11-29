const test=require('node:test'),assert=require('node:assert/strict');
const api=()=>import('../scripts/qa/contracts.mjs');
const complete=()=>({integrity:true,stages:['preflight','source-check','node','known-gaps','browser-inventory','browser','package','package-check','mutation'].map(name=>({name,status:'PASS'}))});
test('QA preserves first failure even when retry succeeds',async()=>{
 const {browserStatus}=await api();assert.equal(browserStatus({status:'flaky',results:[{status:'failed'},{status:'passed'}]}),'FLAKY');
});
test('QA fails closed on missing required cases, duplicate IDs and skips',async()=>{
 const {gate}=await api();const base={...complete(),cases:[{id:'A',status:'PASS',layer:'node-synthetic'}]};
 assert.equal(gate(base,['A','B']).ok,false);assert.equal(gate({...base,cases:[...base.cases,...base.cases]},['A']).ok,false);
 assert.equal(gate({...base,cases:[{id:'A',status:'SKIP'}]},['A']).ok,false);assert.equal(gate(base,['A']).ok,true);
});
test('QA automated gate excludes live and prototype but never hides product failures',async()=>{
 const {gate}=await api();const r={...complete(),cases:[{id:'A',status:'FAIL',layer:'node-synthetic'},{id:'LIVE-X',status:'NOT_RUN',layer:'live-chatgpt'}]};
 assert.equal(gate(r,['A'],false).ok,false);r.cases[0].status='PASS';assert.equal(gate(r,['A'],false).ok,true);assert.equal(gate(r,['A'],true).ok,false);
});
test('QA evidence records configuration and dependency changes in suite hash',async()=>{
 const {identity}=await api();const fs=require('fs'),os=require('os'),path=require('path');const d=fs.mkdtempSync(path.join(os.tmpdir(),'sv-identity-'));
 try{for(const p of ['extension','tests','scripts','qa'])fs.mkdirSync(path.join(d,p));fs.writeFileSync(path.join(d,'extension/manifest.json'),'{}');fs.writeFileSync(path.join(d,'package-lock.json'),'one');
 const a=identity(d);fs.writeFileSync(path.join(d,'package-lock.json'),'two');const b=identity(d);assert.notEqual(a.testSuiteHash,b.testSuiteHash);assert.equal(a.sourceHash,b.sourceHash);
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});
