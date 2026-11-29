// Deliberately separate from passing CI: exit 1 means distribution gate unmet.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const results=[];
function check(name,fn){try{fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'UNMET',reason:e.message});}}
function scenario(name){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cgww-known-gap-'));
 try{
  const invoke=phase=>{
   const r=spawnSync(process.execPath,[path.resolve(__dirname,'../tests/helpers/restart-worker.cjs'),dir,phase,name,path.resolve(__dirname,'../extension/drafts.js')],{encoding:'utf8',timeout:15000});
   assert.equal(r.status,0,r.stderr||String(r.error));return JSON.parse(r.stdout.trim());
  };
  const before=invoke('write'),after=invoke('read'),again=[invoke('read'),invoke('read')];assert.notEqual(before.pid,after.pid);
  console.log(JSON.stringify({scenario:name,before,after,again}));return {before,after,again};
 }finally{assert.equal(path.dirname(dir),path.resolve(os.tmpdir()));assert(path.basename(dir).startsWith('cgww-known-gap-'));fs.rmSync(dir,{recursive:true,force:true});}
}
const pending=scenario('pending-clear');
assert(pending.before.blockedWrite);assert.equal(pending.before.memoryDraft,'');assert.equal(pending.before.clearWriteCompleted,false);
check('pending clear: submitted text must not auto-restore',()=>{for(const r of [pending.after,...pending.again])assert.equal(r.auto,'');});
check('pending clear: uncertain text must remain available for manual recovery',()=>{for(const r of [pending.after,...pending.again])assert.deepEqual(r.backup,['synthetic message']);});
check('pending clear: separate unsent pane remains recoverable without replay',()=>{for(const r of [pending.after,...pending.again]){assert.equal(r.otherAuto,'');assert.deepEqual(r.otherBackup,['synthetic message']);}});
const mixed=scenario('mixed-old-group');
check('old group: submitted pane must not auto-restore sent text',()=>{for(const r of [mixed.after,...mixed.again])assert.equal(r.group,'');});
check('old group: submitted pane backup is manually available',()=>{for(const r of [mixed.after,...mixed.again])assert.deepEqual(r.groupBackup,['synthetic sent']);});
check('old group: truly unsent pane remains recoverable without replay',()=>{for(const r of [mixed.after,...mixed.again]){assert.equal(r.groupOtherAuto,'');assert.deepEqual(r.otherBackup,['synthetic genuinely unsent']);}});
check('old group: unsent backup remains manually available without mixing panes',()=>{for(const r of [mixed.after,...mixed.again])assert.deepEqual(r.groupOtherBackup,['synthetic genuinely unsent']);});
console.log(JSON.stringify({gate:'distribution',results},null,2));
process.exitCode=results.some(r=>r.status==='UNMET')?1:0;
