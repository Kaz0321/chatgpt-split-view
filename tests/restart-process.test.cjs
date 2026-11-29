const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),worker=path.join(__dirname,'helpers/restart-worker.cjs');
const base='75e1a50c442d21d292dc46501f8ad2b3148ddef7';
function run(scenario,baseline=false){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cgww-restart-'));
 try{
  let module=path.join(root,'extension/drafts.js');
  if(baseline){
   const result=spawnSync('git',['show',`${base}:extension/drafts.js`],{cwd:root,encoding:'utf8'});
   assert.equal(result.status,0,'Baseline unavailable: fetch full repository history before this gate');
   module=path.join(dir,'baseline-drafts.cjs');fs.writeFileSync(module,result.stdout);
  }
  const invoke=phase=>{
   const r=spawnSync(process.execPath,[worker,dir,phase,scenario,module],{encoding:'utf8',timeout:15000});
   assert.equal(r.status,0,r.stderr||String(r.error));return JSON.parse(r.stdout.trim());
  };
  const first=invoke('write'); // spawnSync confirms the writer exited before restart
  const next=invoke('read');assert.notEqual(first.pid,next.pid);assert(first.durableFile&&first.bytes>0);
  console.log(JSON.stringify({scenario,baseline,first,next}));return next;
 }finally{
  assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));assert(path.basename(dir).startsWith('cgww-restart-'));
  fs.rmSync(dir,{recursive:true,force:true});
 }
}
test('restart gate proves v1.0.19 replay and corrected disk/process roundtrip',()=>{
 const old=run('clear',true);assert.equal(old.auto,'synthetic message');assert.equal(old.group,'synthetic message');
 const fixed=run('clear');assert.equal(fixed.auto,'');assert.equal(fixed.group,'');assert(fixed.backup.includes('synthetic message'));assert.equal(fixed.other,'synthetic message');
});
test('restart controls retain unsent and failed/cancelled text; empty failure is manually recoverable',()=>{
 for(const scenario of ['unsent','failed','cancelled']){const result=run(scenario);assert.equal(result.auto,'');assert.equal(result.group,'');assert.deepEqual(result.backup,['synthetic message']);assert.deepEqual(result.groupBackup,['synthetic message']);}
 const empty=run('failed-empty');assert.equal(empty.auto,'');assert(empty.backup.includes('synthetic message'));
});
test('old group and pre-observation shutdown retain text for recovery without replay',()=>{
 const old=run('old-group');assert.equal(old.auto,'');assert.equal(old.group,'');assert.deepEqual(old.groupBackup,['synthetic message']);
 const unseen=run('unobserved');assert.equal(unseen.auto,'');assert.deepEqual(unseen.backup,['synthetic message']);
});
