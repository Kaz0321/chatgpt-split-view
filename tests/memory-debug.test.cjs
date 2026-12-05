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
 const data={document:root,host:root,panes:[pane],entries:new Map([[pane.id,{root,iframe:frame}]]),undo:{pane,entry:{root,iframe:frame}},resources:{saveInFlight:false}};
 const before=D.snapshot(data);
 assert.equal(before.heap,null);assert.equal(before.panes[0].frameDOM.status,'inaccessible');
 assert.equal(before.undo.resources.pendingNavigationNodes,1);assert.equal(before.panes[0].draftCodeUnits,13);
 assert.doesNotMatch(JSON.stringify(before),/private-|older|nodeType/);
 data.undo=null;data.panes=[];root.tagName='SPAN';
 assert.equal(before.mainDOM.tags.div,1);assert.equal(before.undo.label,'undo-retained');
 const after=D.snapshot(data);assert.equal(after.undo,null);assert.equal(after.panes.length,0);
});
