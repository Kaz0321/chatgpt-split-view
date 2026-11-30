const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ROOT = path.resolve(process.env.CGWW_SOURCE || path.join(__dirname, '..', 'extension'));
const C = require(path.join(ROOT, 'core.js'));
// Expose lexical functions without initializing any browser UI; production code
// is otherwise unchanged. DOM behaviors below are explicit test doubles.
function harness(extra={}) {
  class Element {}
  const document = {getElementById(){return null;}};
  const sandbox={URL, console, Element, document, CGWWCore:C, ...extra};
  sandbox.window=sandbox; sandbox.top=sandbox;
  const context=vm.createContext(sandbox);
  const source=fs.readFileSync(path.join(ROOT,'workspace.js'),'utf8');
  assert(source.includes('  void initialize();'));
  vm.runInContext(source.replace('  void initialize();', `globalThis.testHooks = {
    historyAnchor, attachEmbeddedNavigation, readOriginalMaxWidth, refreshContentLayout, scheduleContentLayout, actionState, setEqualize, applyColumnWidths, getPaneWidth, syncPaneOrder, reorderPane, attachPaneDrag,
    getOrder(){return state.panes.map(p=>p.id);},
    measureNativeSidebar, tagEmbeddedNavigation, applyIframeSidebarRule,
    setSettings(value) { settings = Core.normalizeSettings(value); },
    setEnabled(value) { state.enabled = value; },
    setLayout(panes, entries, availableWidth, cap) {
      state.panes=panes; entries.forEach((entry,id)=>{entry.root.classList ||= {toggle(){}};paneNodes.set(id,entry);});
      scroller={clientWidth:availableWidth}; originalMaxWidth=cap;
      savePrefs=()=>{}; safeSave=()=>{};
    },
    resize(width) {scroller.clientWidth=width; applyColumnWidths();},
    frameNavCss: FRAME_NAV_CSS,
    captureAssignments() { const calls=[]; assignToActive=(...args)=>calls.push(args); return calls; }
  };`),context);
  return {hooks:sandbox.testHooks,sandbox};
}

test('same-realm history links are detected',()=>{
  const {hooks,sandbox}=harness();
  const anchor=new sandbox.Element(); anchor.closest=()=>anchor;
  assert.equal(hooks.historyAnchor({target:anchor}),anchor);
});

test('folded spines reserve 32px and keep iframe references while equalizing expanded columns',()=>{
  const {hooks}=harness();hooks.setSettings({equalizeColumns:true});
  const panes=[{id:'a',visible:true,folded:true,width:580},{id:'b',visible:true,width:620}],frame={draft:'keep'};
  const entries=new Map(panes.map(p=>[p.id,{root:{style:{}},iframe:frame}]));hooks.setLayout(panes,entries,1000,1400);hooks.applyColumnWidths();
  assert.equal(hooks.getPaneWidth(panes[0]),32);assert.equal(panes[0].width,580);assert.equal(entries.get('a').iframe,frame);
  assert.equal(hooks.getPaneWidth(panes[1]),C.calculateEqualWidth(960,1,1400));
  panes[0].folded=false;hooks.setSettings({equalizeColumns:false,nativePaneWidth:false});hooks.applyColumnWidths();assert.equal(hooks.getPaneWidth(panes[0]),580);
});

test('iframe-realm history links are detected without parent instanceof rejection',()=>{
  const {hooks}=harness();
  const frame=vm.createContext({});
  vm.runInContext('class Element {}; this.Element=Element; this.anchor=new Element(); anchor.closest=()=>anchor; anchor.ownerDocument={defaultView:{Element}};',frame);
  assert.equal(hooks.historyAnchor({target:frame.anchor}),frame.anchor);
});

test('embedded _blank chat link is intercepted rather than opening a browser tab/window',()=>{
  const {hooks}=harness();
  let handler;
  const listeners={};const doc={addEventListener(type,callback){listeners[type]=callback;if(type==='click')handler=callback;},removeEventListener(type){delete listeners[type];}};
  const frame={contentDocument:doc,contentWindow:{location:{origin:C.ORIGIN}}};
  hooks.setEnabled(true);
  const assignments=hooks.captureAssignments();
  hooks.attachEmbeddedNavigation(frame,{id:'pane-one'});assert.equal(typeof listeners.keydown,'function');
  const realm=vm.createContext({});
  vm.runInContext(`class Element {}; this.Element=Element; this.anchor=new Element();
    anchor.ownerDocument={defaultView:{Element}};
    anchor.href='https://chatgpt.com/c/fixture123'; anchor.target='_blank';
    anchor.innerText='Fixture'; anchor.closest=(s)=>s==='a[href]'?anchor:null;`,realm);
  const event={target:realm.anchor,button:0,clientX:400,defaultPrevented:false,
    preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;}};
  handler(event);
  assert.equal(event.defaultPrevented,true,'default navigation must be prevented');
  assert.equal(event.stopped,true);
  assert.equal(assignments.length,1);
});

test('column cap uses measured outer geometry, not the content maximum directly',()=>{
  const {hooks}=harness({CGWWLayout:{inspect(){return {detected:true,outerMax:769};}}});
  assert.equal(hooks.readOriginalMaxWidth(),769);
});

test('unknown content uses a manual outer-width limit, not a claimed native max',()=>{
  const {hooks}=harness({CGWWLayout:{inspect(){return {detected:false,outerMax:1400};}}});
  assert.equal(hooks.readOriginalMaxWidth(),1400);
});

test('manual 320px width survives preferences and session normalization',()=>{
  assert.equal(C.normalizeSettings({paneWidth:320}).paneWidth,320);
  assert.equal(C.normalizeSessionPanes([{url:null,width:320}])[0].width,320);
  assert.equal(C.normalizePanes([{url:'https://chatgpt.com/c/fixture123',width:320}])[0].width,320);
});

test('current ds-sidebar is explicitly hidden even before geometry is available',()=>{
  const {hooks}=harness();
  assert.match(hooks.frameNavCss,/#ds-sidebar\s*[,\{]/);
});

test('new embedded navigation is observed after load without depending on parent pinning',()=>{
  const observed=[];
  let insertedStyle;
  const root={appendChild(el){insertedStyle=el;}};
  const doc={documentElement:root,getElementById(){return insertedStyle;},
    createElement(){return {};},querySelectorAll(){return [];}};
  const {hooks}=harness({MutationObserver:class {constructor(fn){this.callback=fn;} observe(node,options){observed.push(options);}}});
  hooks.setSettings({keepMasterSidebar:false,hideFrameSidebar:true});
  hooks.applyIframeSidebarRule({contentDocument:doc,contentWindow:{location:{origin:C.ORIGIN}},clientWidth:600,clientHeight:800});
  assert.equal(observed.length,1);
  assert.equal(observed[0].subtree,true,'React descendants must be observed, not just root children');
});

test('expanded ASIDE sidebar remains recognized without a matching test id',()=>{
  const aside={getBoundingClientRect(){return {left:0,right:260,width:260,height:750};}};
  const doc={getElementById(){return null;},querySelectorAll(selector){return selector==='aside, nav'?[aside]:[];}};
  const {hooks}=harness({document:doc,getComputedStyle(){return {display:'block',visibility:'visible'};}});
  assert.equal(hooks.measureNativeSidebar(),true);
});

test('equal-width calculations cover 1-8 panes, resize, min/cap and hidden-pane count',()=>{
  for (const count of [1,2,3,4,8]) for (const width of [480,900,1440,1920,3200]) {
    const actual=C.calculateEqualWidth(width,count,768);
    assert.equal(actual,Math.min(768,Math.max(320,Math.floor((width-18-7*(count-1))/count))));
  }
  assert(C.calculateEqualWidth(1440,3,768)<C.calculateEqualWidth(1440,2,768));
});


test('equal-width toggle and repeated resize preserve iframe objects, URLs and draft data',()=>{
  const {hooks}=harness();
  const panes=[{id:'a',width:620,autoWidth:false,visible:true},{id:'b',width:500,autoWidth:false,visible:true},{id:'c',width:440,autoWidth:false,visible:false}];
  const entries=new Map(panes.map(p=>[p.id,{root:{style:{}},iframe:{src:'https://chatgpt.com/c/fixture'+p.id,draft:'unsent-'+p.id}}]));
  const originals=[...entries.values()].map(e=>e.iframe);
  hooks.setLayout(panes,entries,1400,768);
  hooks.setEqualize(true);
  assert.equal(entries.get('a').root.style.width,'687px');
  assert.equal(entries.get('b').root.style.width,'687px');
  hooks.resize(900);
  assert.equal(entries.get('a').root.style.width,'437px');
  assert.equal(entries.get('b').root.style.width,'437px');
  hooks.resize(500);
  assert.equal(entries.get('a').root.style.width,'320px');
  hooks.resize(3000);
  assert.equal(entries.get('a').root.style.width,'768px');
  hooks.setEqualize(false);
  assert.equal(entries.get('a').root.style.width,'620px');
  assert.equal(entries.get('b').root.style.width,'500px');
  [...entries.values()].forEach((entry,i)=>{
    assert.equal(entry.iframe,originals[i]);
    assert.equal(entry.iframe.draft,'unsent-'+panes[i].id);
    assert.equal(entry.iframe.src,'https://chatgpt.com/c/fixture'+panes[i].id);
  });
});

function geometryDelivery(doc,rect) {
  const observers=[];
  return {IntersectionObserver:class {
    constructor(callback,options){assert.equal(options.root,doc);this.callback=callback;this.nodes=new Set();observers.push(this);}
    observe(node){this.nodes.add(node);} unobserve(node){this.nodes.delete(node);} disconnect(){this.nodes.clear();}
  },flush(){for(const observer of observers){const entries=[...observer.nodes].map(target=>({target,boundingClientRect:rect(),rootBounds:{width:600,height:800}}));if(entries.length)observer.callback(entries);}}};
}

test('descendant navigation added after load is marked when parent pinning is off',()=>{
  let callback,style; const candidates=[];
  const doc={documentElement:{appendChild(el){style=el;}},getElementById(){return style;},
    createElement(){return {};},querySelectorAll(){return candidates;}};
  const {hooks}=harness({MutationObserver:class {constructor(fn){callback=fn;} observe(){}}});
  const geometry=geometryDelivery(doc,()=>({left:0,width:260,height:750}));
  hooks.setSettings({keepMasterSidebar:false,hideFrameSidebar:true});
  hooks.applyIframeSidebarRule({contentDocument:doc,contentWindow:{location:{origin:C.ORIGIN},IntersectionObserver:geometry.IntersectionObserver},clientWidth:600,clientHeight:800});
  const attributes={};
  const navigation={isConnected:true,ownerDocument:doc,getBoundingClientRect(){throw Error('Synchronous layout read');},
    getAttribute(name){return attributes[name];},setAttribute(name,value){attributes[name]=value;}};
  candidates.push(navigation);
  callback([{type:'childList',addedNodes:[navigation]}]);
  assert.equal(attributes['data-cgww-embedded-nav'],undefined);geometry.flush();
  assert.equal(attributes['data-cgww-embedded-nav'],'true');
});

test('cross-origin or unavailable embedded documents are not modified',()=>{
  const {hooks}=harness(); let mutations=0;
  const doc={getElementById(){mutations++;},querySelectorAll(){mutations++;}};
  hooks.applyIframeSidebarRule({contentDocument:doc,contentWindow:{location:{origin:'https://example.test'}}});
  hooks.tagEmbeddedNavigation({contentDocument:doc,contentWindow:{location:{origin:'https://example.test'}}});
  hooks.applyIframeSidebarRule({contentDocument:null});
  assert.equal(mutations,0);
});

test('embedded Ctrl/Meta/Alt clicks and external links keep native browser behavior',()=>{
  const {hooks,sandbox}=harness(); let handler;
  hooks.setEnabled(true);const assignments=hooks.captureAssignments();
  hooks.attachEmbeddedNavigation({contentDocument:{addEventListener(type,fn){handler=fn;}},contentWindow:{location:{origin:C.ORIGIN}}},{id:'one'});
  const anchor=new sandbox.Element(); anchor.target='_blank';anchor.closest=()=>anchor;
  for (const modifier of ['ctrlKey','metaKey','altKey','external']) {
    anchor.href=modifier==='external'?'https://example.test/':'https://chatgpt.com/c/fixture123';
    let prevented=false;
    handler({target:anchor,button:0,[modifier]:true,preventDefault(){prevented=true;}});
    assert.equal(prevented,false);
  }
  assert.equal(assignments.length,0);
});


function lateLayoutHarness(deferFrame=false) {
  let style,rect={left:0,width:0,height:0};const attrs={};const listeners={};
  const nav={isConnected:true,getBoundingClientRect(){throw Error('Synchronous layout read');},getAttribute(n){return attrs[n];},setAttribute(n,v){attrs[n]=v;}};
  const doc={documentElement:{appendChild(el){style=el;}},getElementById(){return style;},createElement(){return {};},querySelectorAll(){return [nav];},
    addEventListener(type,fn){listeners['doc:'+type]=fn;},removeEventListener(){}};
  nav.ownerDocument=doc;const geometry=geometryDelivery(doc,()=>rect);
  const win={location:{origin:C.ORIGIN},IntersectionObserver:geometry.IntersectionObserver,requestAnimationFrame(fn){if(!deferFrame)fn();},
    addEventListener(type,fn){listeners['win:'+type]=fn;},removeEventListener(){}};
  const {hooks}=harness({MutationObserver:class{constructor(fn){} observe(){} disconnect(){}}});
  hooks.setSettings({keepMasterSidebar:false,hideFrameSidebar:true});
  hooks.applyIframeSidebarRule({contentDocument:doc,contentWindow:win,clientWidth:600,clientHeight:800});
  geometry.flush();
  return {attrs,listeners,flush:geometry.flush,makeVisible(){rect={left:0,width:220,height:750};}};
}

test('stylesheet finishing after DOM mutation rechecks generic iframe navigation',()=>{
  const h=lateLayoutHarness();assert.equal(h.attrs['data-cgww-embedded-nav'],undefined);h.makeVisible();
  assert.equal(typeof h.listeners['doc:load'],'function');
  h.listeners['doc:load']({target:{tagName:'LINK',rel:'stylesheet'}});
  h.flush();
  assert.equal(h.attrs['data-cgww-embedded-nav'],'true');
});

test('iframe viewport resize rechecks navigation with parent pinning disabled',()=>{
  const h=lateLayoutHarness();h.makeVisible();
  assert.equal(typeof h.listeners['win:resize'],'function');h.listeners['win:resize']();
  h.flush();
  assert.equal(h.attrs['data-cgww-embedded-nav'],'true');
});

test('offscreen iframe stylesheet load does not depend on animation-frame delivery',()=>{const h=lateLayoutHarness(true);h.makeVisible();h.listeners['doc:load']({target:{tagName:'LINK',rel:'stylesheet'}});h.flush();assert.equal(h.attrs['data-cgww-embedded-nav'],'true');});

test('responsive measurement updates ten columns without reloading or replacing their documents',()=>{
  let inspections=0;const applied=[];
  const {hooks,sandbox}=harness({CGWWLayout:{inspect(doc,options){inspections++;return {detected:true,outerMax:doc.outer||754,scrollbarAllowance:Math.max(options.scrollbarAllowance||0,doc.scrollbar||0),columns:[]};},apply(doc){applied.push(doc);}}});
  const panes=Array.from({length:10},(_,i)=>({id:String(i),width:1000,visible:true}));
  const entries=new Map(panes.map((p,i)=>[p.id,{root:{style:{}},iframe:{src:'https://chatgpt.com/c/fixture-'+i,draft:'dummy-'+i,contentDocument:{outer:i===9?769:754,scrollbar:i===9?15:0},contentWindow:{location:{origin:C.ORIGIN}}}}]));
  const original=[...entries.values()].map(e=>[e.iframe,e.iframe.contentDocument]);
  hooks.setLayout(panes,entries,10000,1400);hooks.refreshContentLayout();
  assert.equal(inspections,11);assert.equal(applied.length,10);assert.equal(hooks.actionState().maxWidth,769);
  for(let i=0;i<6;i++){hooks.setEqualize(i%2===0);hooks.resize(i%2?650:10000);hooks.refreshContentLayout();}
  [...entries.values()].forEach((e,i)=>{assert.equal(e.iframe,original[i][0]);assert.equal(e.iframe.contentDocument,original[i][1]);assert.equal(e.iframe.draft,'dummy-'+i);assert.equal(e.iframe.src,'https://chatgpt.com/c/fixture-'+i);assert.equal(panes[i].width,1000);});
  assert.equal(entries.get('9').iframe._cgwwScrollbarAllowance,15);
});
test('unknown conversation keeps outer limit explicit and same frame can become detected later',()=>{
  const doc={detected:false};const {hooks}=harness({CGWWLayout:{inspect(d){return {detected:d===doc&&d.detected,outerMax:754,columns:[],scrollbarAllowance:0};},apply(){}}});
  const iframe={contentDocument:doc,contentWindow:{location:{origin:C.ORIGIN}},src:'https://chatgpt.com/'};
  hooks.setLayout([{id:'a',width:900,visible:true}],new Map([['a',{root:{style:{}},iframe}]]),1000,1400);
  hooks.refreshContentLayout();assert.equal(hooks.actionState().contentWidthDetected,false);assert.equal(hooks.actionState().maxWidth,1400);
  doc.detected=true;hooks.refreshContentLayout();assert.equal(hooks.actionState().contentWidthDetected,true);assert.equal(hooks.actionState().maxWidth,754);assert.equal(iframe.src,'https://chatgpt.com/');
});
test('content measurement coalesces repeated events into one timer',()=>{
  const queued=[];const {hooks}=harness({CGWWLayout:{inspect(){return {detected:false,outerMax:1400,columns:[],scrollbarAllowance:0};},apply(){}},setTimeout(fn,ms){queued.push({fn,ms});return queued.length;}});
  for(let i=0;i<100;i++)hooks.scheduleContentLayout();assert.equal(queued.length,1);assert.equal(queued[0].ms,100);
  queued[0].fn();hooks.scheduleContentLayout();assert.equal(queued.length,2);
});

test('embedded boundary treatment is removed when navigation is shown again',()=>{
  let style;
  const doc={documentElement:{appendChild(el){style=el;}},getElementById(){return style;},
    createElement(){return {};},querySelectorAll(){return [];}};
  const {hooks}=harness({MutationObserver:class {observe(){}}});
  const frame={contentDocument:doc,contentWindow:{location:{origin:C.ORIGIN}},clientWidth:600,clientHeight:800};
  hooks.setSettings({hideFrameSidebar:true});
  hooks.applyIframeSidebarRule(frame);
  assert.match(style.textContent,/main\[class\*="MainContentLeftBorder-"\]/);
  const original=style;
  hooks.setSettings({hideFrameSidebar:false});
  hooks.applyIframeSidebarRule(frame);
  assert.equal(style,original);
  assert.equal(style.textContent,'','native boundary and navigation styles must return together');
});
