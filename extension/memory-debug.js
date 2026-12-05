/* On-demand structural diagnostics. No polling, history, storage or page messages. */
(function(root){
  'use strict';
  function inspectElement(element,{maxNodes=100000}={}){
    if(!Number.isInteger(maxNodes)||maxNodes<1||maxNodes>1000000)throw Error('maxNodes must be 1..1000000');
    if(!element)return {status:'unavailable'};
    const result={status:'ok',nodes:0,elements:0,textNodes:0,textCodeUnits:0,attributes:0,shadowRoots:0,iframes:0,tags:{}};
    const pending=[element];
    while(pending.length&&result.nodes<maxNodes){
      const node=pending.pop();result.nodes++;
      if(node!==element&&node.nextSibling)pending.push(node.nextSibling);
      if(node.nodeType===1){
        result.elements++;result.attributes+=node.attributes?.length||0;
        const tag=String(node.tagName).toLowerCase();result.tags[tag]=(result.tags[tag]||0)+1;
        if(tag==='iframe')result.iframes++;
        if(node.shadowRoot){result.shadowRoots++;pending.push(node.shadowRoot);}
      }else if(node.nodeType===3){result.textNodes++;result.textCodeUnits+=(node.nodeValue||'').length;}
      if(node.firstChild)pending.push(node.firstChild);
    }
    if(pending.length)result.status='truncated';
    return result;
  }
  function frameResources(frame){
    return {
      visualSuspended:!!frame?._cgwwVisualSuspended,
      mutationObserver:!!frame?._cgwwFrameObserver,
      navigationObserver:!!frame?._cgwwNavGeometry?.observer,
      pendingNavigationNodes:frame?._cgwwNavGeometry?.pending?.size||0,
      draftRecovery:!!frame?._cgwwDraftRecovery,
      navigationCleanup:!!frame?._cgwwNavigationCleanup,
      frameCleanup:!!frame?._cgwwFrameCleanup
    };
  }
  function paneSnapshot(pane,entry,label,options){
    const frame=entry?.iframe;
    let frameDOM={status:frame?'inaccessible':'unloaded'};
    try{if(frame?.contentDocument)frameDOM=inspectElement(frame.contentDocument,options);}catch{/* Navigating or cross-origin. */}
    return {label,visible:!!pane?.visible,folded:!!pane?.folded,connected:!!entry?.root?.isConnected,
      draftCodeUnits:typeof pane?.draft==='string'?pane.draft.length:0,
      backupCodeUnits:(pane?.draftBackups||[]).reduce((n,s)=>n+(typeof s==='string'?s.length:0),0),
      backupCount:pane?.draftBackups?.length||0,
      chromeDOM:inspectElement(entry?.root,options),frameDOM,resources:frameResources(frame)};
  }
  function snapshot({document,host,panes,entries,undo,resources,performance},options){
    let heap=null;
    try{
      const memory=performance?.memory;
      if(memory&&Number.isFinite(memory.usedJSHeapSize))heap={usedBytes:memory.usedJSHeapSize,totalBytes:memory.totalJSHeapSize,limitBytes:memory.jsHeapSizeLimit};
    }catch{/* Optional nonstandard browser metric. */}
    return {schemaVersion:1,at:new Date().toISOString(),
      scope:'DOM counts overlap across scopes. Frame documents are separate. JS heap is browser-provided, approximate, and NOT per element or per pane.',
      heap,mainDOM:inspectElement(document,options),extensionDOM:inspectElement(host,options),
      panes:panes.map((pane,i)=>paneSnapshot(pane,entries.get(pane.id),`pane-${i+1}`,options)),
      undo:undo?paneSnapshot(undo.pane,undo.entry,'undo-retained',options):null,
      resources:{...resources}};
  }
  const api={inspectElement,snapshot};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CGWWMemoryDebug=api;
})(globalThis);
