const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const run=(...args)=>spawnSync(process.execPath,[require.resolve('../scripts/process-memory.mjs'),...args],{encoding:'utf8',timeout:20000});
test('local process counters export one numeric row per PID without titles or paths',()=>{
  const r=run('--renderer',String(process.pid));
  assert.equal(r.status,0,r.stderr);
  const lines=r.stdout.trim().split(/\r?\n/);assert.equal(lines.length,2);
  const row=lines[1].split(',');
  assert.equal(row.length,8);assert.equal(row[1],'renderer');assert.equal(row[2],String(process.pid));
  assert(Number(row[3])>0);assert.equal(row[4],'0.00');assert.equal(row[7],'ok');
  for(const value of row.slice(3,7))assert.match(value,/^(?:\d+\.\d+)?$/);
});
test('shared PID, malformed arguments and disappeared processes never produce fake zero samples',()=>{
  for(const args of [['--renderer','0'],['--renderer','1;echo'],['--browser','42','--renderer','42'],['--count','3']]){
    assert.equal(run(...args).status,2);
  }
  const r=run('--browser','2147483647');
  assert.equal(r.status,1);assert.match(r.stdout,/2147483647,,,,,unavailable/);
});
