const test=require('node:test'),assert=require('node:assert/strict');
test('live acceptance rejects self-declared PASS without native observations and candidate artifact identity',async()=>{
 const {validateLiveEvidence,obligations}=await import('../scripts/qa/live-contract.mjs');
 const ids=require('../qa/requirements.json').liveCases.map(c=>c.id);assert.deepEqual(Object.keys(obligations).sort(),ids.sort());
 const identity={sourceHash:'s',testSuiteHash:'t',packageHash:'p'};
 const claim={...identity,schemaVersion:2,runId:'run',chromeVersion:'browser',testedAt:'now',operator:'QA',cases:[{id:'LIVE-SENT',status:'PASS',result:'ok'}]};
 assert.throws(()=>validateLiveEvidence(claim,identity,__dirname),/OBSERVATION_MISSING/);
 assert.throws(()=>validateLiveEvidence({...claim,sourceHash:'old'},identity,__dirname),/IDENTITY_MISMATCH/);
 assert.doesNotThrow(()=>validateLiveEvidence({...claim,cases:[{id:'LIVE-SENT',status:'BLOCKED'}]},identity,__dirname));
 const falseClaim={...claim,cases:[{...claim.cases[0],observations:obligations['LIVE-SENT'].map(check=>({check,expected:true,actual:false,passed:true,at:new Date().toISOString()}))}]};
 assert.throws(()=>validateLiveEvidence(falseClaim,identity,__dirname),/OBSERVATION_CONTRADICTED/);
});
