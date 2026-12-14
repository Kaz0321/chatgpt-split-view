/* Manual, content-free diagnostics. Never retain a frame or document for a later sample. */
(function(root){
  'use strict';
  const keys=new WeakMap(),frames=new WeakMap(),documents=new WeakMap();
  let nextKey=0,nextDocument=0;
  function paneKey(pane){
    if(!keys.has(pane))keys.set(pane,++nextKey);
    return keys.get(pane);
  }
  function registerFrame(frame){
    // UA memory attribution uses the container ID. Duplicate chat URLs are common.
    const id='cgww-frame-'+root.crypto.randomUUID();
    frames.set(frame,id);
    frame.id=id;
  }
  function inspectElement(element,{maxNodes=100000,exclude,budget}={}){
    if(!Number.isInteger(maxNodes)||maxNodes<1||maxNodes>1000000)throw Error('maxNodes must be 1..1000000');
    if(!element)return {status:'unavailable'};
    if(budget?.remaining===0)return {status:'limit'};
    const result={status:'ok',nodes:0,elements:0,textNodes:0,textCodeUnits:0,attributes:0,
      shadowRoots:0,iframes:0,messages:0,images:0,canvases:0,videos:0,
      imageRGBABytes:0,canvasRGBABytes:0,tags:Object.create(null)};
    const limit=Math.min(maxNodes,budget?.remaining??maxNodes);
    const pending=[element];
    while(pending.length&&result.nodes<limit){
      const node=pending.pop();
      if(node!==element&&node.nextSibling)pending.push(node.nextSibling);
      if(node===exclude)continue;
      result.nodes++;
      if(node.nodeType===1){
        result.elements++;result.attributes+=node.attributes?.length||0;
        const tag=String(node.tagName).toLowerCase();
        // Only allow known names into reports, never arbitrary custom element names.
        const kind=/^(div|span|p|a|button|article|pre|code|svg|img|canvas|video|iframe|input|textarea|table|li)$/.test(tag)?tag:'other';
        result.tags[kind]=(result.tags[kind]||0)+1;
        if(node.hasAttribute?.('data-message-author-role'))result.messages++;
        if(tag==='iframe')result.iframes++;
        if(tag==='img'){
          result.images++;
          result.imageRGBABytes+=(node.naturalWidth||0)*(node.naturalHeight||0)*4;
        }
        if(tag==='canvas'){
          result.canvases++;
          result.canvasRGBABytes+=(node.width||0)*(node.height||0)*4;
        }
        if(tag==='video')result.videos++;
        if(node.shadowRoot){result.shadowRoots++;pending.push(node.shadowRoot);}
      }else if(node.nodeType===3){
        result.textNodes++;result.textCodeUnits+=node.length??node.nodeValue?.length??0;
      }
      if(node.firstChild)pending.push(node.firstChild);
    }
    if(pending.length)result.status='truncated';
    if(budget)budget.remaining-=result.nodes;
    return result;
  }

  function paneSnapshot(pane,entry,label,options){
    const frame=entry?.iframe;
    let frameDOM={status:frame?'inaccessible':'unloaded'};
    try{
      const doc=frame?.contentDocument;
      if(doc)frameDOM=doc.readyState==='loading'||doc.URL==='about:blank'?{status:'loading'}:inspectElement(doc,options);
    }catch{/* Cross-origin or navigating. */}
    return {label,key:paneKey(pane),visible:!!pane.visible,folded:!!pane.folded,
      connected:!!entry?.root?.isConnected,loaded:!!frame,
      draftCodeUnits:pane.draft?.length||0,
      backupCodeUnits:(pane.draftBackups||[]).reduce((n,s)=>n+(typeof s==='string'?s.length:0),0),
      backupCount:pane.draftBackups?.length||0,
      frameDOM,resources:{
        mutationObserver:!!frame?._cgwwFrameObserver,
        navigationObserver:!!frame?._cgwwNavGeometry?.observer,
        pendingNavigationNodes:frame?._cgwwNavGeometry?.pending?.size||0,
        draftRecovery:!!frame?._cgwwDraftRecovery,
        navigationCleanup:!!frame?._cgwwNavigationCleanup,frameCleanup:!!frame?._cgwwFrameCleanup
      }};
  }

  function snapshot({document,host,panes,entries,undo,resources,performance,enabled,dialog},{maxNodes=100000}={}){
    const options={maxNodes,budget:{remaining:500000}};
    let heap=null;
    try{
      const memory=performance?.memory;
      if(Number.isFinite(memory?.usedJSHeapSize))heap={usedBytes:memory.usedJSHeapSize,
        totalBytes:memory.totalJSHeapSize,limitBytes:memory.jsHeapSizeLimit};
    }catch{/* Optional Chromium metric. */}
    return {schemaVersion:1,at:new Date().toISOString(),enabled:!!enabled,
      scope:'Shared JS heap, not process RAM. RGBA is a size model (4 bytes/pixel), not measured allocation. Do not sum these metrics.',
      heap,mainDOM:inspectElement(document,{...options,exclude:host}),
      extensionDOM:inspectElement(host,{...options,exclude:dialog}),
      panes:panes.map((pane,i)=>paneSnapshot(pane,entries.get(pane.id),'pane-'+(i+1),options)),
      undo:undo?paneSnapshot(undo.pane,undo.entry,'undo-retained',options):null,
      resources:{...resources}};
  }

  // Capture primitive identities only. A slow measurement can outlive a close,
  // Undo, reorder or reload. Never assign shared buckets by URL or position.
  function owners({panes,entries,undo}){
    const ids=new Map();
    function add(pane,entry){
      const frame=entry?.iframe,id=frames.get(frame);
      if(!id||id!==frame.id)return;
      try{
        const doc=frame.contentDocument;
        if(!doc||doc.readyState==='loading'||doc.URL==='about:blank')return;
        if(!documents.has(doc))documents.set(doc,++nextDocument);
        ids.set(id,{key:paneKey(pane),documentKey:documents.get(doc)});
      }catch{/* Leave inaccessible buckets unattributed. */}
    }
    for(const p of panes)add(p,entries.get(p.id));
    if(undo)add(undo.pane,undo.entry);
    return ids;
  }
  function attribute(sample,before,after,mainURL){
    const result={status:'ok',totalBytes:sample.bytes,mainBytes:null,byPane:{},unattributedBytes:sample.bytes};
    // Chromium may omit container metadata for same-URL child windows. If more
    // than one bucket could be the top window, leave all of them unattributed.
    let mainCandidate=null,ambiguous=false;
    for(const item of sample.breakdown){
      if(item.attribution?.length!==1||!Number.isSafeInteger(item.bytes)||item.bytes<=0)continue;
      const [a]=item.attribution;
      if(a.scope!=='Window')continue;
      const id=a.container?.id,prior=before.get(id),now=after.get(id);
      if(prior&&now&&prior.key===now.key&&prior.documentKey===now.documentKey){
        const {key}=prior;
        result.byPane[key]=(result.byPane[key]||0)+item.bytes;
      }else if(!a.container&&mainURL&&a.url===mainURL){
        if(mainCandidate!==null)ambiguous=true;
        mainCandidate=item.bytes;
        continue;
      }else continue;
      result.unattributedBytes-=item.bytes;
    }
    if(!ambiguous&&mainCandidate!==null){
      result.mainBytes=mainCandidate;
      result.unattributedBytes-=mainCandidate;
    }
    return result;
  }
  function create(getState,win){
    let inFlight=null;
    function memorySnapshot(options){return snapshot(getState(),options);}
    function memoryDetails(){
      if(inFlight)return inFlight;
      const run=async()=>{
        let ua={status:'unsupported'};
        if(win.crossOriginIsolated&&typeof win.performance?.measureUserAgentSpecificMemory==='function'){
          const before=owners(getState()),url=win.location.href;
          try{
            const sample=await win.performance.measureUserAgentSpecificMemory();
            ua=attribute(sample,before,owners(getState()),win.location.href===url?url:null);
          }catch{ua={status:'failed'};}
        }
        return {...memorySnapshot(),ua};
      };
      inFlight=run().finally(()=>{inFlight=null;});
      return inFlight;
    }
    return Object.freeze({inspectElement,memorySnapshot,memoryDetails});
  }
  const api={inspectElement,registerFrame,snapshot,attribute,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CGWWMemoryDebug=api;
})(globalThis);
