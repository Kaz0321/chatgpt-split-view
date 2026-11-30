const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');const Core=require('../extension/core.js');
function harness(extra={}){const chrome={runtime:{id:'self',getURL:p=>'chrome-extension://self/'+p}},ctx={CGWWCore:Core,URL,document:{getElementById(){return null;}},chrome,...extra};ctx.window=ctx;ctx.top=ctx;ctx.innerWidth=1271;vm.createContext(ctx);let s=fs.readFileSync(require.resolve('../extension/workspace.js'),'utf8').replace('  void initialize();',`globalThis.api={nativeRailState,measureNativeSidebar,sidebarWidth,handleAction,reloadPane,assignToActive,pinMasterSidebar,releaseMasterSidebar,startMasterWatch,stopMasterWatch,tryExpandNativeSidebar,set(panes,entries=new Map()){state.enabled=true;state.panes=panes;entries.forEach((e,id)=>paneNodes.set(id,e));safeSave=()=>{};savePrefs=()=>{};},settings(v){settings=Core.normalizeSettings(v);},capture(){const calls=[];addPane=(...a)=>calls.push(a);return calls;},captureEnable(){setEnabled=v=>state.enabled=v;},captureMeasure(v){measureNativeSidebar=()=>v;},captureOpener(el){findNativeOpener=typeof el==='function'?el:()=>el;},sender(){return {id:'self',url:chrome.runtime.getURL('popup.html')}}};`);vm.runInContext(s,ctx);return{ctx,a:ctx.api};}
test('popup status accepts extension popup only, does not return URLs or drafts',()=>{const{a}=harness();a.set([{id:'a',title:'A',url:'private',visible:false}]);let r;a.handleAction({type:'CGWW_ACTION',action:'status'},a.sender(),x=>r=x);assert.equal(r.ok,true);assert.deepEqual(Object.keys(r.hiddenPanes[0]).sort(),['id','title']);for(const sender of [{id:'other',url:'chrome-extension://self/popup.html'},{id:'self',url:'https://chatgpt.com/'},{...a.sender(),tab:{id:1}}]){a.handleAction({type:'CGWW_ACTION',action:'status'},sender,x=>r=x);assert.equal(r.ok,false);}});
test('popup commands enable and clamp widths; unknown and invalid URL rejected',()=>{const{a}=harness();const panes=[{id:'a',width:500,visible:true}];a.set(panes);a.captureEnable();let r;a.handleAction({type:'CGWW_ACTION',action:'disable'},a.sender(),x=>r=x);assert.equal(r.enabled,false);a.handleAction({type:'CGWW_ACTION',action:'enable'},a.sender(),x=>r=x);assert.equal(r.enabled,true);a.handleAction({type:'CGWW_ACTION',action:'width',value:1},a.sender(),x=>r=x);assert.equal(panes[0].width,320);a.handleAction({type:'CGWW_ACTION',action:'addUrl',url:'https://example.com/'},a.sender(),x=>r=x);assert.equal(r.ok,false);a.handleAction({type:'CGWW_ACTION',action:'nope'},a.sender(),x=>r=x);assert.equal(r.ok,false);});
test('incoming history appends right and never hides active conversation',()=>{const{a}=harness();let p=[{id:'a',url:'https://chatgpt.com/c/a',visible:true},{id:'b',url:'https://chatgpt.com/c/b',visible:true}];a.set(p);const calls=a.capture();a.assignToActive('https://chatgpt.com/c/c','C');assert.equal(calls.length,1);assert.equal(calls[0][2],true);assert.equal(p[0].visible,true);assert.equal(p[1].visible,true);});
test('reload cancel never reloads or reads draft; approve reloads chosen frame only',()=>{let accepted=false,n=0,other=0;const{a}=harness({confirm:()=>accepted});const foot={dataset:{},setAttribute(){}};a.set([{id:'a'},{id:'b'}],new Map([['a',{foot,iframe:{contentWindow:{location:{reload(){n++;}}}}}],['b',{foot,iframe:{contentWindow:{location:{reload(){other++;}}}}}]]));a.reloadPane({id:'a'});assert.equal(n,0);accepted=true;a.reloadPane({id:'a'});assert.equal(n,1);assert.equal(other,0);});
test('sidebar width leaves readable column space when narrowing',()=>{const{a,ctx}=harness();assert.equal(a.sidebarWidth(),348);ctx.innerWidth=520;assert.equal(a.sidebarWidth(),160);ctx.innerWidth=400;assert.equal(a.sidebarWidth(),120);a.settings({sidebarVisible:false});assert.equal(a.sidebarWidth(),0);});
test('automatic opener is not clicked twice in same missing episode',()=>{const{a}=harness();a.set([]);a.captureMeasure(false);let clicks=0;a.captureOpener({click(){clicks++;}});a.tryExpandNativeSidebar();a.tryExpandNativeSidebar();assert.equal(clicks,1);a.tryExpandNativeSidebar(true);assert.equal(clicks,2);});
test('native parent pin is reversible and does not write existing inline styles',()=>{let attrs={},removed=0,style={textContent:'',remove(){removed++;}};const native={childElementCount:1,setAttribute(k,v){attrs[k]=v;},removeAttribute(k){delete attrs[k];}};const{a}=harness({document:{getElementById(){},querySelectorAll(){return[native];},createElement(){return style;},documentElement:{appendChild(){}}}});a.set([]);a.pinMasterSidebar();assert.equal(attrs['data-cgww-master-sidebar'],'true');assert.match(style.textContent,/position:fixed!important/);a.releaseMasterSidebar();assert.equal(attrs['data-cgww-master-sidebar'],undefined);assert.equal(removed,1);});
test('source removes persistent toolbar/insertion and declares actual action popup',()=>{const s=fs.readFileSync(require.resolve('../extension/workspace.js'),'utf8'),m=require('../extension/manifest.json');assert.equal(s.includes("const toolbar = create("),false);assert.equal(s.includes("button('✓'"),false);assert.equal(s.includes("button('×'"),true);assert.equal(s.includes('setInterval(ensureMasterSidebar'),false);assert.equal(m.action.default_popup,'popup.html');});

test('split sidebar ignores legacy hide and unpin preferences and repins replacement without hiding CSS',()=>{
 let native=null;const styles=[];const doc={getElementById(){return null;},querySelectorAll(){return native?[native]:[];},createElement(){const style={textContent:'',removed:false,remove(){this.removed=true;}};styles.push(style);return style;},documentElement:{appendChild(){}}};
 const {a}=harness({document:doc});a.set([]);
 for(let cycle=0;cycle<3;cycle++){
  a.settings({sidebarVisible:false,keepMasterSidebar:false});a.pinMasterSidebar();assert.equal(styles.some(s=>/display:none!important/.test(s.textContent)),false);
  let clicks=0;a.captureMeasure(false);a.captureOpener({click(){clicks++;}});a.tryExpandNativeSidebar();a.tryExpandNativeSidebar();assert.equal(clicks,1);
  const attrs={};native={childElementCount:1,isConnected:true,setAttribute(k,v){attrs[k]=v;},removeAttribute(k){delete attrs[k];}};
  a.pinMasterSidebar();assert.equal(attrs['data-cgww-master-sidebar'],'true');const pinnedStyle=styles.at(-1);assert.match(pinnedStyle.textContent,/display:block!important/);assert.doesNotMatch(pinnedStyle.textContent,/display:none!important/);
  a.captureMeasure(true);a.tryExpandNativeSidebar();
  native.isConnected=false;native=null;a.pinMasterSidebar();assert.equal(pinnedStyle.removed,true,'stale pin is removed when native DOM disappears');
 }
});


test('modern native rail stays expanded at configured width across close, legacy preferences and DOM replacement',()=>{
 let collapsed=true,present=true,clicks=0;
 const content={hasAttribute:()=>collapsed},rail={getBoundingClientRect:()=>({width:52})};
 const outer={getBoundingClientRect:()=>({left:40,right:380,width:340,height:900})};
 const document={getElementById(){},querySelector(s){return !present?null:s==='[data-slate-sidebar-content]'?content:rail;},querySelectorAll(){return[outer];}};
 const {a}=harness({document,getComputedStyle:()=>({display:'block',visibility:'visible'})});a.set([]);a.settings({sidebarWidth:340});a.captureOpener(()=>collapsed?{click(){clicks++;collapsed=false;}}:null);
 for(let i=0;i<4;i++){
  collapsed=true;assert.equal(a.measureNativeSidebar(),false);assert.equal(a.sidebarWidth(),340);a.tryExpandNativeSidebar();assert.equal(clicks,i+1);
  assert.equal(a.measureNativeSidebar(),true);assert.equal(a.sidebarWidth(),340);a.tryExpandNativeSidebar();assert.equal(clicks,i+1);
  a.settings({sidebarVisible:false,keepMasterSidebar:false,sidebarWidth:340});assert.equal(a.sidebarWidth(),340);
  a.settings({sidebarVisible:true,sidebarWidth:340});assert.equal(a.sidebarWidth(),340);
 }
 collapsed=true;assert.equal(a.sidebarWidth(),340);
 present=false;assert.equal(a.nativeRailState(),null);assert.equal(a.sidebarWidth(),340);
 present=true;assert.equal(a.sidebarWidth(),340);
 a.captureOpener({click(){clicks++;}});a.tryExpandNativeSidebar();assert.equal(clicks,5);
 a.captureOpener({click(){clicks++;}});a.tryExpandNativeSidebar();assert.equal(clicks,5,'replacing the opener during the same closed episode does not repeat an automatic click');
 a.tryExpandNativeSidebar(true);assert.equal(clicks,6,'an explicit user display request may retry');
});

test('sidebar observer watches native collapse and peek attributes inside the pinned panel',()=>{
 let callback,options,scheduled=0;const inner={nodeType:1,id:''};
 const native={nodeType:1,childElementCount:1,setAttribute(){},removeAttribute(){},contains:n=>n===inner};
 const doc={getElementById(){},querySelectorAll:()=>[native],createElement:()=>({textContent:'',remove(){}}),documentElement:{appendChild(){}},addEventListener(){}};
 const {a}=harness({document:doc,MutationObserver:class{constructor(fn){callback=fn;}observe(el,o){options=o;}},requestAnimationFrame(){scheduled++;return 1;},addEventListener(){}});
 a.set([]);a.pinMasterSidebar();a.startMasterWatch();
 for(const name of ['data-sidebar-collapsed','data-slate-sidebar-peeking','data-app-shell-sidebar-open'])assert.ok(options.attributeFilter.includes(name));
 callback([{type:'attributes',target:inner}]);callback([{type:'attributes',target:inner}]);assert.equal(scheduled,1);
});
