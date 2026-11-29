const {test}=require('node:test');
const assert=require('node:assert/strict');
const compare=async statuses=>{
 const {compareNativeUI}=await import('../scripts/qa/native-ui-comparison.mjs');
 return compareNativeUI(Object.entries(statuses).map(([mode,status])=>({id:`NATIVE-${mode}-SEARCH`,status})));
};
test('native comparison never blames the extension when the baseline fails',async()=>{
 const report=await compare({BASE:'FAIL',OFF:'FAIL',ON:'FAIL'});
 assert.equal(report.operations[0].verdict,'BASELINE_UNVERIFIED');assert.equal(report.counts.EXTENSION_REGRESSION,0);
});
test('native comparison does not pass an unexecuted split mode',async()=>{
 assert.equal((await compare({BASE:'PASS',OFF:'PASS'})).operations[0].verdict,'INCOMPLETE');
});
test('native comparison detects installed-disabled as well as enabled regressions',async()=>{
 for(const failed of ['OFF','ON']){
  const report=await compare({BASE:'PASS',OFF:'PASS',ON:'PASS',[failed]:'FAIL'});
  assert.equal(report.operations[0].verdict,'EXTENSION_REGRESSION');
 }
});
test('native comparison requires three passing operation oracles',async()=>{
 assert.equal((await compare({BASE:'PASS',OFF:'PASS',ON:'PASS'})).operations[0].verdict,'PASS');
 assert.equal((await compare({OFF:'PASS',ON:'PASS'})).operations[0].verdict,'BASELINE_UNVERIFIED');
});
