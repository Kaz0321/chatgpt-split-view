const test=require('node:test'),assert=require('node:assert/strict'),P=require('../extension/persistence.js'),C=require('../extension/core.js');
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};}
async function replay(ops){
 let durable={},session={},fail=false,serial=0,inflight=0,maxInflight=0,write=0;const local={get:async k=>structuredClone(k===null?durable:{[k]:durable[k]}),async set(v){inflight++;maxInflight=Math.max(maxInflight,inflight);try{await new Promise(r=>setTimeout(r,++write%2?3:0));if(fail)throw Error('injected quota');Object.assign(durable,structuredClone(v));}finally{inflight--;}}};
 const storage={local,session:{get:async k=>structuredClone({[k]:session[k]}),set:async v=>Object.assign(session,structuredClone(v))}};
 let store=P.create(storage,()=>`seq${++serial}`),claim=await store.handle({action:'load'},1),seq=0;
 let model=[{id:'a',url:C.ORIGIN+'/c/sequenceaaa',draft:'A',visible:true},{id:'b',url:C.ORIGIN+'/c/sequencebbb',draft:'B',visible:true}],committed=null;
 const save=()=>store.handle({action:'save',id:claim.id,token:claim.token,sequence:++seq,snapshot:{enabled:true,panes:structuredClone(model)}},1);
 for(const op of ops){
  if(op===0)model[0].draft+='x';
  if(op===1)model.reverse();
  if(op===2)model[0].visible=!model[0].visible;
  if(op===3){await save();committed=structuredClone(model);}
  if(op===4){fail=true;try{await assert.rejects(save(),/injected quota/);}finally{fail=false;}}
  if(op===5&&committed){session={};store=P.create(storage,()=>`seq${++serial}`);claim=await store.handle({action:'load'},1);seq=0;assert.deepEqual(claim.snapshot.panes.map(p=>[p.id,p.draft,p.visible]),committed.map(p=>[p.id,p.draft,p.visible]));model=structuredClone(committed);}
  if(op===6){const before=structuredClone(durable);await assert.rejects(store.handle({action:'save',id:claim.id,token:'foreign',sequence:999,snapshot:{panes:[]}},1),/Stale/);assert.deepEqual(durable,before);}
  if(op===7){const a=structuredClone(model);const first=save();model[0].draft+='last';const second=save();await Promise.all([second,first]);committed=structuredClone(model);assert.notDeepEqual(a,committed);}
  if(op===8){const expected=structuredClone(model);const group=await store.handle({action:'saveGroup',id:claim.id,token:claim.token,name:'Sequence group',snapshot:{panes:model}},1);for(let n=0;n<2;n++){const restored=await store.handle({action:'readGroup',id:group.id},1);assert.deepEqual(restored.snapshot.panes.map(p=>[p.id,p.url,p.draft,p.visible]),expected.map(p=>[p.id,p.url,p.draft,p.visible]));}assert.equal(Object.keys(durable).filter(k=>k===P.GROUP_PREFIX+group.id).length,1);}
  if(op===9){const stale=structuredClone(model);model[0].draft+='newest';seq+=2;await store.handle({action:'save',id:claim.id,token:claim.token,sequence:seq,snapshot:{panes:model}},1);const before=structuredClone(durable);await assert.rejects(store.handle({action:'save',id:claim.id,token:claim.token,sequence:seq-1,snapshot:{panes:stale}},1),/Stale/);assert.deepEqual(durable,before);committed=structuredClone(model);}
  assert.equal(maxInflight<=1,true,'storage commits must remain serialized despite inverse latency');
 }
}
for(const seed of [1,7,19,83,271,1024,20261129,0xffffffff])test(`SEQUENCE-${seed} delayed/failed saves preserve ownership, order and durable recovery`,async()=>{
 const rng=random(seed),ops=[3,8,9,...Array.from({length:45},()=>rng()%10)];
 try{await replay(ops);}catch(error){let minimal=ops.slice();for(let i=0;i<minimal.length;){const shorter=minimal.filter((_,n)=>n!==i);try{await replay(shorter);i++;}catch{minimal=shorter;}}error.message+=`\nseed=${seed}; minimizedOperations=${JSON.stringify(minimal)}`;throw error;}
});
