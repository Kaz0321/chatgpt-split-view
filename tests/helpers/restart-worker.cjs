// Node subprocess + disk-backed storage adapter. NOT a browser/extension E2E.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [directory,phase,scenario,draftModule]=process.argv.slice(2);
const D=require(draftModule),P=require('../../extension/persistence.js'),C=require('../../extension/core.js');
const disk=path.join(directory,'local.json');
const read=()=>fs.existsSync(disk)?JSON.parse(fs.readFileSync(disk,'utf8')):{};
let holdWorkspaceWrite=false,blockedWrite=false;
const area=(persistent)=>{let memory={};return {
 async get(key){const data=persistent?read():memory;return structuredClone(key===null?data:{[key]:data[key]});},
 async set(value){if(persistent){
  if(holdWorkspaceWrite&&Object.keys(value).some(k=>k.startsWith(P.PREFIX))){blockedWrite=true;await new Promise(()=>{});}
  fs.writeFileSync(disk,JSON.stringify({...read(),...value}));
 }else Object.assign(memory,structuredClone(value));}
};};
const store=P.create({local:area(true),session:area(false)},()=>crypto.randomUUID());
function editor(value=''){
 const events={};class Area{get value(){return this.v||'';}set value(v){this.v=v;}}
 const el=new Area();el.value=value;el.tagName='TEXTAREA';
 const doc={querySelector:()=>el,addEventListener:(name,fn)=>events[name]=fn,removeEventListener(){},defaultView:{HTMLTextAreaElement:Area,Event:class{constructor(type){this.type=type;}},addEventListener(){},removeEventListener(){}}};
 el.ownerDocument=doc;el.dispatchEvent=e=>events[e.type]?.({target:el});return {el,doc,events};
}
(async()=>{
 const host=C.ORIGIN+'/c/synthetic001',claim=await store.handle({action:'load'},1,host);
 if(phase==='write'){
  const panes=[{id:'one',url:host,title:'Synthetic',visible:true,draft:'synthetic message'},
   {id:'two',url:C.ORIGIN+'/c/synthetic002',title:'Other',visible:true,draft:'synthetic message'}];
  if(scenario==='mixed-old-group'){
   // Ground truth belongs only to the test, never to production send detection.
   panes[0].draft='synthetic sent';panes[0].draftBackups=['synthetic sent'];
   panes[1].draft='synthetic genuinely unsent';panes[1].draftBackups=['synthetic genuinely unsent'];
  }
  const e=editor(panes[0].draft),writes=[];let sequence=0;
  const snapshot=()=>({enabled:true,panes:structuredClone(panes)});
  const save=()=>writes.push(store.handle({action:'save',id:claim.id,token:claim.token,sequence:++sequence,snapshot:snapshot()},1));
  const r=D.connect(e.doc,panes[0],save);save();
  let oldGroup;
  if(['old-group','mixed-old-group','pending-clear'].includes(scenario))oldGroup=(await store.handle({action:'saveGroup',id:claim.id,token:claim.token,name:'Before action',snapshot:snapshot()},1)).id;
  if(scenario==='pending-clear'){
   await Promise.all(writes); // durable pre-send draft exists
   holdWorkspaceWrite=true;save();await new Promise(r=>setImmediate(r));
   if(!blockedWrite)throw Error('Old write was not held');
   const trace=['prior-draft-committed','old-write-blocked','synthetic-send-success'];
   e.el.value='';trace.push('host-cleared');r.attempt();trace.push('clear-observed-and-queued');
   fs.writeFileSync(path.join(directory,'group.json'),JSON.stringify(oldGroup));
   console.log(JSON.stringify({phase,pid:process.pid,kind:'node-synthetic',writes:sequence,durableFile:true,bytes:fs.statSync(disk).size,
    trace,blockedWrite,memoryDraft:panes[0].draft,memoryBackups:panes[0].draftBackups,clearWriteCompleted:false}));
   // Pending promises have no I/O handles: Node exits without releasing either
   // storage operation. No pagehide and no final flush is allowed in this case.
   return;
  }
  if(['clear','failed-empty','old-group','mixed-old-group','unobserved'].includes(scenario)){
   e.el.value='';if(scenario!=='unobserved')r.attempt();
  }
  // No pagehide/capture. Old write and later clear write use the real store queue.
  await Promise.all(writes);
  const group=oldGroup||(await store.handle({action:'saveGroup',id:claim.id,token:claim.token,name:'After action',snapshot:snapshot()},1)).id;
  fs.writeFileSync(path.join(directory,'group.json'),JSON.stringify(group));
  console.log(JSON.stringify({phase,pid:process.pid,kind:'node-synthetic',writes:sequence,durableFile:fs.existsSync(disk),bytes:fs.statSync(disk).size}));
 }else{
  const groupId=JSON.parse(fs.readFileSync(path.join(directory,'group.json'),'utf8'));
  const group=await store.handle({action:'readGroup',id:groupId},1);
  const restored=claim.snapshot.panes[0],e=editor();D.connect(e.doc,restored,()=>{});
  const ge=editor();D.connect(ge.doc,group.snapshot.panes[0],()=>{});
  const other=claim.snapshot.panes[1].draft,groupOther=group.snapshot.panes[1].draft;
  const oe=editor(),goe=editor();D.connect(oe.doc,claim.snapshot.panes[1],()=>{});D.connect(goe.doc,group.snapshot.panes[1],()=>{});
  // Commit the migrated candidates, then allow another process to restart.
  await store.handle({action:'save',id:claim.id,token:claim.token,sequence:1,snapshot:claim.snapshot},1);
  console.log(JSON.stringify({phase,pid:process.pid,kind:'node-synthetic',auto:e.el.value,group:ge.el.value,
   backup:restored.draftBackups||[],other,otherAuto:oe.el.value,otherBackup:claim.snapshot.panes[1].draftBackups||[],
   groupBackup:group.snapshot.panes[0].draftBackups||[],groupOther,groupOtherAuto:goe.el.value,
   groupOtherBackup:group.snapshot.panes[1].draftBackups||[]}));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
