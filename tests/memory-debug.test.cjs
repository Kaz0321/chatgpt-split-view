const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../extension/memory-debug.js');
function node(type,children=[],extra={}){
 const n={nodeType:type,...extra,firstChild:children[0]||null};
 children.forEach((child,i)=>child.nextSibling=children[i+1]||null);return n;
}
test('element diagnostics count nested and shadow DOM without escaping the selected subtree',()=>{
 const text=node(3,[],{nodeValue:'secret'}),frame=node(1,[],{tagName:'IFRAME'});
 const shadow=node(11,[node(1,[],{tagName:'BUTTON'})]);
 const root=node(1,[text,frame],{tagName:'DIV',attributes:[{}],shadowRoot:shadow,nextSibling:node(1,[],{tagName:'ASIDE'})});
 const result=D.inspectElement(root);
 assert.equal(result.nodes,5);assert.equal(result.elements,3);assert.equal(result.textCodeUnits,6);
 assert.equal(result.shadowRoots,1);assert.equal(result.iframes,1);assert.equal(result.tags.aside,undefined);
 assert.equal(JSON.stringify(result).includes('secret'),false);
 assert.equal(D.inspectElement(root,{maxNodes:2}).status,'truncated');
 assert.throws(()=>D.inspectElement(root,{maxNodes:0}),/maxNodes/);
 assert.equal(D.inspectElement(null).status,'unavailable');
});
test('snapshots separate active and undo resources, omit private content and retain no node references',()=>{
 const pane={id:'private-id',title:'private-title',url:'private-url',draft:'private-draft',draftBackups:['older'],visible:true};
 const root=node(1,[],{tagName:'DIV',isConnected:true});
 const frame={_cgwwFrameObserver:{},_cgwwNavGeometry:{observer:{},pending:new Set([root])},get contentDocument(){throw Error('cross origin');}};
 const data={document:node(9,[root]),host:node(1,[],{tagName:'DIV'}),panes:[pane],entries:new Map([[pane.id,{root,iframe:frame}]]),undo:{pane,entry:{root,iframe:frame}},resources:{saveInFlight:false}};
 const before=D.snapshot(data);
 assert.equal(before.heap,null);assert.equal(before.panes[0].frameDOM.status,'inaccessible');
 assert.equal(before.undo.resources.pendingNavigationNodes,1);assert.equal(before.panes[0].draftCodeUnits,13);
 assert.doesNotMatch(JSON.stringify(before),/private-|older|nodeType/);
 data.undo=null;data.panes=[];root.tagName='SPAN';
 assert.equal(before.mainDOM.tags.div,1);assert.equal(before.undo.label,'undo-retained');
 const after=D.snapshot(data);assert.equal(after.undo,null);assert.equal(after.panes.length,0);
});

test('diagnostics distinguish main and controls, cap walks, and count pixels without reading media or text',()=>{
 const canvas=node(1,[],{tagName:'CANVAS',width:4096,height:2048});
 const img=node(1,[],{tagName:'IMG',naturalWidth:16,naturalHeight:8});
 const text={nodeType:3,length:25,get nodeValue(){throw Error('text read');}};
 const host=node(1,[canvas],{tagName:'div'});
 const doc=node(9,[node(1,[text,img,host],{tagName:'private-tag'})]);
 const r=D.snapshot({document:doc,host,panes:[]});
 assert.equal(r.mainDOM.nodes,4);assert.equal(r.mainDOM.textCodeUnits,25);
 assert.equal(r.mainDOM.imageRGBABytes,512);assert.equal(r.mainDOM.canvasRGBABytes,0);
 assert.equal(r.extensionDOM.canvasRGBABytes,33554432);
 assert.doesNotMatch(JSON.stringify(r),/private-tag/);
 assert.equal(D.inspectElement(doc,{budget:{remaining:0}}).status,'limit');
});

test('UA memory keeps shared bytes unassigned and never matches duplicate URLs or replaced frames',()=>{
 const url='https://example.com/private',top={scope:'Window',url};
 const pane=id=>({...top,container:{id,src:url}});
 const sample={bytes:100,breakdown:[
   {bytes:10,attribution:[top]},{bytes:15,attribution:[pane('a')]},{bytes:5,attribution:[pane('a')]},
   {bytes:10,attribution:[pane('b')]},{bytes:20,attribution:[pane('a'),pane('b')]},
   {bytes:10,attribution:[pane('unknown')]},{bytes:30,attribution:[]}
 ]};
 const first={key:1,documentKey:20},second={key:2,documentKey:22};
 const before=new Map([['a',first],['b',second]]);
 const same=D.attribute(sample,before,new Map([['b',second],['a',first]]),url);
 assert.deepEqual(same.byPane,{1:20,2:10});assert.equal(same.unattributedBytes,60);
 const r=D.attribute(sample,before,new Map([['b',{...second,documentKey:23}],['a',first]]),url);
 assert.equal(r.totalBytes,100);assert.equal(r.mainBytes,10);
 assert.deepEqual(r.byPane,{1:20});assert.equal(r.unattributedBytes,70);
 assert.doesNotMatch(JSON.stringify(r),/private/);
});

test('manual detail coalesces requests and maintains anonymous identity across reorder and undo',async()=>{
 const a={id:'secret-a'},b={id:'secret-b'},frame={contentDocument:{}};D.registerFrame(frame);
 const data={panes:[a,b],entries:new Map([[a.id,{iframe:frame}]])};
 let calls=0;
 const win={crossOriginIsolated:true,location:{href:'private'},performance:{async measureUserAgentSpecificMemory(){
   calls++;return {bytes:64,breakdown:[{bytes:64,attribution:[{scope:'Window',container:{id:frame.id}}]}]};
 }}};
 const api=D.create(()=>data,win);
 const key=api.memorySnapshot().panes[0].key;assert.equal(calls,0);
 const request=api.memoryDetails();assert.equal(request,api.memoryDetails());
 data.panes.reverse();
 const s=await request;assert.equal(calls,1);assert.equal(s.panes[1].key,key);
 assert.equal(s.ua.byPane[key],64);assert.doesNotMatch(JSON.stringify(s),/secret|private/);
 data.panes=[b];data.undo={pane:a,entry:data.entries.get(a.id)};
 assert.equal(api.memorySnapshot().undo.key,key);
 const stale=api.memoryDetails();
 frame.contentDocument={};
 const changed=await stale;
 assert.deepEqual(changed.ua.byPane,{});assert.equal(changed.ua.unattributedBytes,64);
 win.performance.measureUserAgentSpecificMemory=async()=>{throw Error('private');};
 assert.equal((await api.memoryDetails()).ua.status,'failed');
 win.crossOriginIsolated=false;assert.equal((await api.memoryDetails()).ua.status,'unsupported');
});

test('same-URL windows without container IDs are never silently billed to the main page',()=>{
 const url='https://example.com/',top={scope:'Window',url};
 const owner={key:7,documentKey:2},ids=new Map([['first',owner]]);
 const sample={bytes:120,breakdown:[
   {bytes:20,attribution:[top]},
   {bytes:40,attribution:[{...top,container:{id:'first'}}]},
   {bytes:60,attribution:[top]}
 ]};
 const r=D.attribute(sample,ids,ids,url);
 assert.equal(r.mainBytes,null);
 assert.deepEqual(r.byPane,{7:40});
 assert.equal(r.unattributedBytes,80);
});
