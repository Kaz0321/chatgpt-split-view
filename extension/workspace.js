/*
 * ChatGPT Wide Workspace - strictly local, opt-in UI proof of concept.
 * Does not touch cookies, fetch endpoints, transcripts, or bypass frame security headers.
 * The site remains the top-level origin; only its existing history sidebar remains visible.
 */
(() => {
  'use strict';
  if (window !== window.top || !window.CGWWCore || document.getElementById('cgww-host')) return;
  const Core = window.CGWWCore;
  const Layout = window.CGWWLayout;
  const splitWidths = new WeakMap();
  const Drafts = window.CGWWDrafts;
  let workspaceId = null;
  let initializing=false,initialized=false,restoringWorkspace=false,durableToken=null,saveSequence=0,pendingSnapshot=null,saveInFlight=false;
  let savePromise=null,saveProblem=false,saveBadge,undoButton,restoreBadge,autoRestored=false,lastClosed=null,undoTimer=null,switching=false;
  const SESSION_KEY = 'cgww.v1.workspace';
  const PREF_KEY = 'cgww.v1.preferences';
  let settings = Core.normalizeSettings();
  let state = { enabled: false, panes: [], activeId: null };
  let closedPanes = [];
  const paneNodes = new Map();
  // Runtime-only: never persist loading state or discard an existing document.
  const deferredRestoredPanes = new WeakSet();
  let host, shadow, panel, launcher, scroller, flashNode, infoButton;
  let draggedPaneId=null, statusTimer=null;
  let overlay, overlayMenu, viewToggle, menuControls, overlayPosition=null;
  let sidebarHandle,sidebarRegionHidden=false;
  let equalButton, maxWidthNote, nativeSidebarCheck;
  let geometryObserver = null;
  let masterObserver=null,masterFrame=null,masterStyle=null,pinnedMaster=null,pendingOpener=null,masterSidebarHidden=false;
  const masterContentShells=new Set();
  let retainedSidebarForSplit=false;
  let sidebarSizer=null,measuredSidebarWidth=null,lockedNativeWidth=null;
  let nativeMenuObserver=null,nativeMenuFrame=null,nativeMenuStyle=null;
  const nativeMenuMarks=new Map();
  let menuFitStyle=null,menuSizer=null;
  const watchedMenus=new Set();
  const nativeCloseLocks=new Map();
  let sidebarOpenedForSplit=null,sidebarInitiallyClosed=false;
  let extensionStopped=false,titleSyncTimer=null;
  let nativeModalOpen=false,nativePageRoute=null;
  const ACTION_MENU='[role="menu"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [data-radix-menu-content], [aria-haspopup="menu"], [aria-haspopup="true"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="option"], [aria-haspopup="dialog"], [aria-haspopup="listbox"], dialog';
  let originalMaxWidth = 1400; // outer pane cap, not the text/content cap
  let contentWidthDetected=false,contentLayoutTimer=null,contentLayoutObserver=null;
  let settingsInputs = null;
  const SIDE_NAV = '.app-shell-left-panel, #app-shell-sidebar, #ds-sidebar, #stage-slideover-sidebar, [data-testid="sidebar"], [data-app-navigation-rail], [data-app-action-sidebar-scroll], [data-sidebar-destination]';
  const FRAME_NAV_CSS = `
    .app-shell-left-panel,
    #app-shell-sidebar,
    #ds-sidebar,
    #stage-slideover-sidebar,
    [data-testid="sidebar"],
    [data-app-navigation-rail],
    [data-app-action-sidebar-scroll],
    [data-sidebar-destination],
    [data-testid="sidebar-navigation"],
    [data-testid="navigation-sidebar"],
    [data-cgww-embedded-nav="true"] {
      display: none !important; visibility: hidden !important;
      width: 0 !important; min-width: 0 !important; max-width: 0 !important;
      overflow: hidden !important;
    }
    :root { --sidebar-width: 0px; --sidebar-current-width: 0px; }
    /* The hidden navigation's divider belongs to the adjacent main surface.
       Keep this inside the iframe-only, hideFrameSidebar stylesheet. */
    main[class*="MainContentLeftBorder-"] { border-left-width: 0 !important; }
    /* Modern app-shell paints the rail separately from the hidden aside:
       a workspace ::before and a transparent PageSurface with a shadow. */
    [data-app-shell-frame] {
      --app-shell-navigation-rail-width: 0px !important;
      --app-shell-left-panel-width: 0px !important;
      --app-shell-animated-left-panel-width: 0px !important;
    }
    [data-app-shell-workspace]::before {
      inset-inline-start: 0 !important;
      border-start-start-radius: 0 !important;
      border-end-start-radius: 0 !important;
    }
    [data-app-shell-workspace] > [class*="PageSurface-"] {
      display: none !important;
    }
  `;

  function newId() {
    return crypto.randomUUID ? crypto.randomUUID() : `p${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }

  function setStatus(text, isWarning = false) {
    if (!flashNode) return;
    flashNode.textContent = text;
    flashNode.classList.toggle('warning', isWarning);
    if(infoButton)infoButton.title=text;
    flashNode.parentElement.hidden=false;
    clearTimeout(statusTimer);statusTimer=setTimeout(()=>{if(flashNode)flashNode.parentElement.hidden=true;},4500);
  }

  function readOriginalMaxWidth() {
    if(!Layout)return 1400;
    const measurement=Layout.inspect(document,{compact:true,gutter:settings.contentPadding});
    contentWidthDetected=measurement.detected;
    return measurement.outerMax;
  }

  function refreshContentLayout() {
    contentLayoutTimer=null;
    if(extensionStopped||!Layout)return;
    const native=Layout.inspect(document,{compact:true,gutter:settings.contentPadding});
    const nativeContentMax=native.detected&&native.columns?.length?Math.max(...native.columns.map(c=>c.contentMax)):undefined;
    const caps=native.detected?[native.outerMax]:[];let unknownFrame=false;
    let splitChanged=false;
    for(const entry of paneNodes.values()){
      const frame=entry.iframe;
      try{
        if(frame?._cgwwPane?.folded)continue;
        if(!frame?.contentDocument||frame.contentWindow.location.origin!==Core.ORIGIN){
          if(frame?._cgwwPane)splitChanged=splitWidths.delete(frame._cgwwPane)||splitChanged;
          continue;
        }
        const doc=frame.contentDocument;
        splitChanged=syncSplitPane(frame._cgwwPane,doc,frame.contentWindow.location.href)||splitChanged;
        if(isSplitWide(frame._cgwwPane)){Layout.apply(doc,{columns:[]});continue;}
        if(frame._cgwwContentDocument!==doc){frame._cgwwContentDocument=doc;frame._cgwwScrollbarAllowance=0;}
        const measurement=Layout.inspect(doc,{compact:true,gutter:settings.contentPadding,contentMax:nativeContentMax,scrollbarAllowance:frame._cgwwScrollbarAllowance||0});
        frame._cgwwScrollbarAllowance=measurement.scrollbarAllowance;
        Layout.apply(doc,measurement);
        if(measurement.detected)caps.push(measurement.outerMax);else unknownFrame=true;
      }catch{if(frame?._cgwwPane)splitChanged=splitWidths.delete(frame._cgwwPane)||splitChanged;/* Do not inspect cross-origin pages. */}
    }
    const detected=caps.length>0?!unknownFrame:(!unknownFrame&&contentWidthDetected),next=detected&&caps.length?Math.max(...caps):(unknownFrame?1400:originalMaxWidth);
    if(next!==originalMaxWidth||detected!==contentWidthDetected){originalMaxWidth=next;contentWidthDetected=detected;applyColumnWidths();syncOverlay();}
    else if(splitChanged)applyColumnWidths();
  }

  function scheduleContentLayout() {
    if(extensionStopped||!Layout||contentLayoutTimer!==null)return;
    contentLayoutTimer=setTimeout(refreshContentLayout,100);
  }

  // Modern ChatGPT keeps the rail mounted while its conversation list peeks.
  // Its forced outer width is not evidence that the list is expanded.
  function nativeRailState() {
    const content=document.querySelector?.('[data-slate-sidebar-content]');
    const rail=document.querySelector?.('[data-app-navigation-rail]');
    if(!content||!rail)return null;
    return {collapsed:content.hasAttribute('data-sidebar-collapsed'),width:Math.max(0,rail.getBoundingClientRect().width)};
  }

  function measureNativeSidebar() {
    // Retained native content can be drawn locally without toggling the site's
    // shared sidebar preference (which also affects other ChatGPT windows).
    if(state.enabled&&!nativeModalOpen&&!sidebarRegionHidden){
      const retained=Array.from(pinnedMaster?.querySelectorAll?.('[data-slate-sidebar-content]')||[]);
      if(retained.some(el=>{
        const r=el.getBoundingClientRect(),css=getComputedStyle(el);
        return el.childElementCount>0&&r.width>0&&r.height>0&&css.display!=='none'&&css.visibility!=='hidden';
      }))return true;
    }
    if(nativeRailState()?.collapsed||findNativeOpener())return false;
    const selectors = '.app-shell-left-panel, #app-shell-sidebar, #ds-sidebar, #stage-slideover-sidebar, [data-testid="sidebar"], [data-testid="sidebar-navigation"]';
    const nodes = Array.from(document.querySelectorAll(selectors));
    // Some ChatGPT variants expose the expanded pane as a nav/aside landmark.
    nodes.push(...Array.from(document.querySelectorAll('aside, nav')).slice(0, 15));
    return nodes.some(el => {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      return r.left < 80 && r.right > 175 && r.width >= 175 && r.height > 180 && st.display !== 'none' && st.visibility !== 'hidden';
    });
  }

  const NATIVE_OPEN_LABELS = ['Open sidebar','Show sidebar','サイドバーを開く','サイドバーを表示','サイドバーを表示する'];
  const NATIVE_CLOSE_LABELS = ['Close sidebar','Hide sidebar','サイドバーを閉じる','サイドバーを非表示','サイドバーを非表示にする'];
  const MASTER_SIDEBAR='.app-shell-left-panel, #app-shell-sidebar, #ds-sidebar, #stage-slideover-sidebar, [data-testid="sidebar"], [data-testid="sidebar-navigation"]';
  // Window-specific main page presentation. Never invoke a site preference
  // toggle or carry this override into a split pane, workspace or saved group.
  let mainSidebarMode='default',mainSidebarRequest=0,mainSidebarNode=null,mainSidebarStyle=null,mainSidebarSizer=null;
  function clearMainSidebar(){
    if(!mainSidebarNode&&!mainSidebarStyle)return;
    mainSidebarSizer?.disconnect();mainSidebarSizer=null;
    mainSidebarNode?.removeAttribute('data-cgww-main-sidebar');
    document.documentElement.removeAttribute('data-cgww-main-fixed');
    document.documentElement.style.removeProperty('--cgww-main-inset');
    mainSidebarNode=null;
    mainSidebarStyle?.remove();mainSidebarStyle=null;
  }
  function syncMainSidebar(){
    if(extensionStopped||state.enabled||mainSidebarMode==='default'){clearMainSidebar();return;}
    const node=Array.from(document.querySelectorAll(MASTER_SIDEBAR)).find(el=>
      !el.closest('dialog,[role="dialog"],[role="alertdialog"],[role="menu"]'));
    if(!node){clearMainSidebar();return;}
    if(mainSidebarNode===node&&mainSidebarStyle?.isConnected&&
       node.getAttribute('data-cgww-main-sidebar')===mainSidebarMode)return;
    clearMainSidebar();mainSidebarNode=node;
    node.setAttribute('data-cgww-main-sidebar',mainSidebarMode);
    mainSidebarStyle=document.createElement('style');
    mainSidebarStyle.id='cgww-main-sidebar-style';
    mainSidebarStyle.textContent=`
      [data-cgww-main-sidebar="hide"]{display:none!important}
      [data-cgww-main-sidebar="hide"] + main{margin-left:0!important}
      html[data-cgww-main-fixed] [data-cgww-main-sidebar="show"] + main{margin-left:var(--cgww-main-inset)!important}
      [data-cgww-main-sidebar="show"]{
        display:flex!important;visibility:visible!important;opacity:1!important;
        transform:none!important;translate:none!important;clip-path:none!important;
        min-width:min(260px,70vw)!important;pointer-events:auto!important
      }
      [data-cgww-main-sidebar="show"] :has([data-slate-sidebar-content]),
      [data-cgww-main-sidebar="show"] [data-slate-sidebar-content]{
        display:flex!important;visibility:visible!important;opacity:1!important;
        content-visibility:visible!important;transform:none!important;translate:none!important;
        clip:auto!important;clip-path:none!important;pointer-events:auto!important;
        min-width:0!important;max-width:100%!important;width:100%!important;
        margin:0!important;height:100%!important
      }
      [data-cgww-main-sidebar="show"] [data-slate-sidebar-content]{
        display:block!important;position:relative!important;inset:auto!important;flex:1 1 0!important
      }`;
    document.documentElement.appendChild(mainSidebarStyle);
    // Fixed sidebars do not reserve space in the document flow.
    if(mainSidebarMode==='show'&&node.nextElementSibling?.matches('main')){
      const align=()=>{
        if(mainSidebarNode!==node||mainSidebarMode!=='show'||state.enabled)return;
        const style=document.documentElement.style;
        const fixed=getComputedStyle(node).position==='fixed';
        document.documentElement.toggleAttribute('data-cgww-main-fixed',fixed);
        if(fixed)
          style.setProperty('--cgww-main-inset',Math.max(0,node.getBoundingClientRect().right)+'px');
        else style.removeProperty('--cgww-main-inset');
      };
      align();
      mainSidebarSizer=new ResizeObserver(align);mainSidebarSizer.observe(node);
    }
  }
  async function refreshMainSidebar(){
    if(extensionStopped||!chrome.runtime?.id)return;
    const request=++mainSidebarRequest;
    try{
      const result=await chrome.runtime.sendMessage({type:'CGWW_MAIN_SIDEBAR'});
      if(extensionStopped||request!==mainSidebarRequest)return;
      mainSidebarMode=result?.ok&&['show','hide'].includes(result.mode)?result.mode:'default';
    }catch{
      if(extensionStopped||request!==mainSidebarRequest)return;
      mainSidebarMode='default';
    }
    syncMainSidebar();
    if(viewToggle&&!state.enabled)mountReturnButton();
  }

  function nativeSidebarControls(open) {
    const labels=open?NATIVE_OPEN_LABELS:NATIVE_CLOSE_LABELS;
    const testid=open?'open-sidebar-button':'close-sidebar-button';
    return Array.from(document.querySelectorAll('button, [role="button"]')).filter(el=>{
      if(el.getAttribute('data-testid')!==testid&&!labels.includes(el.getAttribute('aria-label')))return false;
      if(open)return true;
      // A sub-UI can use exactly the same close label or test ID. Only the
      // master history control belongs to our split-navigation lock.
      if(el.closest('dialog, [role="dialog"], [role="alertdialog"], [role="menu"]'))return false;
      if(el.closest(MASTER_SIDEBAR))return true;
      // Some layouts keep the shared open/close toggle in the page header.
      // Do not treat headers belonging to other sections as that shell header.
      const header=el.closest('header, [role="banner"]');
      return !!header&&!header.closest('section, article, aside')&&
        header===Array.from(document.querySelectorAll('header, [role="banner"]')).find(h=>
          !h.closest('dialog, [role="dialog"], [role="alertdialog"], [role="menu"], section, article, aside'));
    });
  }
  function findNativeOpener() {
    return nativeSidebarControls(true).find(el=>{
      const r=el.getBoundingClientRect(),st=getComputedStyle(el);
      return !el.disabled&&!el.hidden&&r.width>0&&r.height>0&&st.display!=='none'&&st.visibility!=='hidden';
    })||null;
  }
  function restoreNativeCloseLocks() {
    for(const [el,original] of nativeCloseLocks){
      if(original.disabled!==undefined)el.disabled=original.disabled;
      if(original.aria===null)el.removeAttribute('aria-disabled');else el.setAttribute('aria-disabled',original.aria);
    }
    nativeCloseLocks.clear();
  }
  function lockNativeSidebarClose() {
    if(!state.enabled||nativeModalOpen){restoreNativeCloseLocks();return;}
    const controls=new Set(nativeSidebarControls(false));
    for(const [el,original] of nativeCloseLocks){
      if(controls.has(el))continue;
      if(original.disabled!==undefined)el.disabled=original.disabled;
      if(original.aria===null)el.removeAttribute('aria-disabled');else el.setAttribute('aria-disabled',original.aria);
      nativeCloseLocks.delete(el);
    }
    for(const el of controls){
      if(!nativeCloseLocks.has(el))nativeCloseLocks.set(el,{disabled:typeof el.disabled==='boolean'?el.disabled:undefined,aria:el.getAttribute('aria-disabled')});
      if('disabled' in el&&!el.disabled)el.disabled=true;
      if(el.getAttribute('aria-disabled')!=='true')el.setAttribute('aria-disabled','true');
    }
  }
  function blockNativeSidebarClose(event) {
    if(!state.enabled||nativeModalOpen)return;
    if(['keydown','keyup'].includes(event.type)&&!['Enter',' ','Spacebar'].includes(event.key))return;
    const control=event.target?.closest?.('button, [role="button"]');
    if(!control||!nativeSidebarControls(false).includes(control))return;
    event.preventDefault();event.stopImmediatePropagation();
  }

  function sidebarWidth() {
    if(state.enabled&&sidebarRegionHidden)return 0;
    if(!state.enabled&&!settings.sidebarVisible)return 0;
    return sidebarDisplayWidth();
  }
  function followsNativeWidth() {
    return settings.nativeSidebarWidth&&(!settings.sidebarLocked||lockedNativeWidth===null);
  }
  function sidebarLimit() {
    return Math.min(520,Math.max(120,(window.innerWidth||1024)-40-320));
  }
  function sidebarDisplayWidth() {
    const width=settings.nativeSidebarWidth?(lockedNativeWidth??measuredSidebarWidth):null;
    return Math.min(width??settings.sidebarWidth,sidebarLimit());
  }
  function readSidebarWidth() {
    if(!pinnedMaster||!followsNativeWidth())return;
    const width=pinnedMaster.getBoundingClientRect?.()?.width;
    if(!width)return;
    if(settings.sidebarLocked){
      lockedNativeWidth=Math.max(180,width);
      scheduleMasterSidebar();
    }
    if(width===measuredSidebarWidth)return;
    measuredSidebarWidth=width;
    updateGeometry();placeOverlay();
    if(menuControls&&shadow.activeElement!==menuControls.sidebar)
      menuControls.sidebar.value=String(Math.round(sidebarDisplayWidth()));
  }

  function releaseMasterSidebar(resetPending=true) {
    sidebarSizer?.disconnect();sidebarSizer=null;measuredSidebarWidth=null;
    for(const node of masterContentShells)node.removeAttribute('data-cgww-sidebar-shell');
    masterContentShells.clear();
    if(pinnedMaster){pinnedMaster.removeAttribute('data-cgww-master-sidebar');pinnedMaster=null;}
    masterStyle?.remove();masterStyle=null;if(resetPending)pendingOpener=null;masterSidebarHidden=false;
    if(!state.enabled){retainedSidebarForSplit=false;restoreNativeCloseLocks();}
  }

  function pinMasterSidebar() {
    if(!state.enabled||nativeModalOpen){releaseMasterSidebar(!state.enabled);return;}
    if(masterSidebarHidden)releaseMasterSidebar();
    const candidates=Array.from(document.querySelectorAll('.app-shell-left-panel, #app-shell-sidebar, #ds-sidebar, #stage-slideover-sidebar, [data-testid="sidebar"], [data-testid="sidebar-navigation"]'));
    const native=candidates.find(el=>el.childElementCount>0);
    if(!native){if(pinnedMaster&&!pinnedMaster.isConnected)releaseMasterSidebar(false);return;}
    if(pinnedMaster!==native){
      sidebarSizer?.disconnect();measuredSidebarWidth=null;
      pinnedMaster?.removeAttribute('data-cgww-master-sidebar');
      pinnedMaster=native;native.setAttribute('data-cgww-master-sidebar','true');
      if(typeof ResizeObserver==='function'){
        sidebarSizer=new ResizeObserver(readSidebarWidth);
        sidebarSizer.observe(native,{box:'border-box'});
      }
    }
    // A collapsed native sidebar can retain its list inside translated/clipped
    // shells. Scope overrides to that known list's ancestors, not all children.
    const shells=new Set();
    for(const content of native.querySelectorAll?.('[data-slate-sidebar-content]')||[]){
      if(content.childElementCount>0)retainedSidebarForSplit=true;
      for(let node=content.parentElement;node&&node!==native;node=node.parentElement)shells.add(node);
    }
    for(const node of masterContentShells)if(!shells.has(node))node.removeAttribute('data-cgww-sidebar-shell');
    for(const node of shells)if(!masterContentShells.has(node))node.setAttribute('data-cgww-sidebar-shell','');
    masterContentShells.clear();for(const node of shells)masterContentShells.add(node);
    if(!masterStyle){masterStyle=document.createElement('style');masterStyle.id='cgww-master-pin';document.documentElement.appendChild(masterStyle);}
    // The app-shell sidebar relies on flex stretch to size its overflow wrapper.
    // Forcing it to block collapses the height of its contained/absolute content.
    // In automatic mode the site still owns width. Only constrain it to keep
    // the conversation usable and expand a collapsed rail into a readable list.
    const limit=sidebarLimit(),rail=native.querySelector?.('[data-app-navigation-rail]');
    const collapsed=native.querySelector?.('[data-sidebar-collapsed]')||native.getAttribute?.('data-app-shell-sidebar-open')==='false';
    const floor=collapsed?260+(rail?.getBoundingClientRect().width||0):180;
    const sizing=followsNativeWidth()
      ?`min-width:${Math.min(floor,limit)}px!important;max-width:${limit}px!important`
      :`width:${sidebarDisplayWidth()}px!important;min-width:0!important;max-width:${sidebarDisplayWidth()}px!important`;
    const css=`[data-cgww-master-sidebar="true"]{display:block!important;visibility:visible!important;opacity:1!important;position:fixed!important;inset:0 auto 0 40px!important;transform:none!important;translate:none!important;${sizing};height:100dvh!important;max-height:100dvh!important;box-sizing:border-box!important;margin:0!important;padding:0!important;overflow-x:hidden!important;overflow-y:auto!important;z-index:2147483644!important;pointer-events:auto!important}.app-shell-left-panel[data-cgww-master-sidebar="true"]{display:flex!important}[data-cgww-master-sidebar="true"]>:only-child{box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important}`;
    // Hide only the allocated display region. Keep the native DOM and its
    // expanded state, without clicking ChatGPT's collapse control.
    const regionCss=sidebarRegionHidden?'[data-cgww-master-sidebar="true"]{visibility:hidden!important;clip-path:inset(0 100% 0 0)!important;pointer-events:none!important}':'';
    const contentCss=`[data-cgww-master-sidebar="true"] [data-cgww-sidebar-shell]{display:flex!important;visibility:visible!important;opacity:1!important;content-visibility:visible!important;transform:none!important;translate:none!important;clip:auto!important;clip-path:none!important;margin:0!important;padding:0!important;gap:0!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;height:100%!important}
[data-cgww-master-sidebar="true"] [data-slate-sidebar-content]{display:block!important;flex:1 1 0!important;visibility:visible!important;opacity:1!important;content-visibility:visible!important;transform:none!important;translate:none!important;clip:auto!important;clip-path:none!important;position:relative!important;inset:auto!important;margin:0!important;width:auto!important;min-width:0!important;max-width:100%!important;height:100%!important;pointer-events:auto!important}`;
    // The explicit extension hide control still hides the entire display region.
    const hiddenContentCss=sidebarRegionHidden?'[data-cgww-master-sidebar="true"] [data-cgww-sidebar-shell],[data-cgww-master-sidebar="true"] [data-slate-sidebar-content]{visibility:hidden!important;pointer-events:none!important}':'';
    const displayCss=css+contentCss+regionCss+hiddenContentCss;
    if(masterStyle.textContent!==displayCss)masterStyle.textContent=displayCss;
    readSidebarWidth();
  }

  function tryExpandNativeSidebar(userInitiated = false) {
    if (!state.enabled || measureNativeSidebar()) {pendingOpener=null;return true;}
    // Once this session can render native retained content, temporary unmounts
    // must not fall back to toggling the shared preference in other windows.
    if(retainedSidebarForSplit)return false;
    // Split navigation stays expanded. Attempt only once per closed episode;
    // observing an expanded sidebar above resets the retry boundary.
    const opener=findNativeOpener();
    // One automatic attempt per visible opener episode. No polling/double clicks.
    if(!opener||(!userInitiated&&pendingOpener))return false;
    pendingOpener=opener;
    if(sidebarInitiallyClosed&&!sidebarOpenedForSplit&&pinnedMaster)sidebarOpenedForSplit={node:pinnedMaster,opener};
    opener.click();return true;
  }

  function restoreSidebarBeforeSplit() {
    const opened=sidebarOpenedForSplit;sidebarOpenedForSplit=null;
    if(!opened?.node.isConnected||!measureNativeSidebar())return;
    const controls=nativeSidebarControls(false).filter(el=>!el.disabled);
    const close=controls.find(el=>el===opened.opener||opened.node.contains(el))||(controls.length===1?controls[0]:null);
    close?.click();
  }

  function scheduleMasterSidebar() {
    if(masterFrame!==null||!state.enabled)return;
    masterFrame=requestAnimationFrame(()=>{masterFrame=null;ensureMasterSidebar();});
  }

  function startMasterWatch() {
    if(masterObserver||typeof MutationObserver!=='function')return;
    const relevant=node=>node?.nodeType===1&&node.id!=='cgww-host'&&node.id!=='cgww-master-pin'&&
      (node===document.body||node===document.documentElement||node===pinnedMaster||pinnedMaster?.contains?.(node)||node.contains?.(pinnedMaster)||node.matches?.(SIDE_NAV+', button')||node.querySelector?.(SIDE_NAV));
    masterObserver=new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'?relevant(r.target):Array.from(r.addedNodes||[]).concat(Array.from(r.removedNodes||[])).some(relevant)))scheduleMasterSidebar();});
    masterObserver.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','aria-expanded','data-sidebar-collapsed','data-slate-sidebar-peeking','data-app-shell-sidebar-open','aria-label','data-testid','disabled','aria-disabled']});
    window.addEventListener('resize',scheduleMasterSidebar);document.addEventListener('transitionend',scheduleMasterSidebar,true);
  }

  function stopMasterWatch() {
    masterObserver?.disconnect();masterObserver=null;
    if(masterFrame!==null){cancelAnimationFrame(masterFrame);masterFrame=null;}
    window.removeEventListener('resize',scheduleMasterSidebar);document.removeEventListener('transitionend',scheduleMasterSidebar,true);releaseMasterSidebar();
  }

  // Native action menus are commands, not history navigation. This also covers
  // links and retargeted events, before either history or new-chat interception.
  function isNativeActionMenuEvent(event) {
    const path=typeof event.composedPath==='function'?event.composedPath():[event.target];
    return path.some(node=>node?.matches?.(ACTION_MENU)||node?.closest?.(ACTION_MENU));
  }

  function clearNativeMenuMarks() {
    for(const [node,attrs] of nativeMenuMarks)for(const attr of attrs)node.removeAttribute(attr);
    nativeMenuMarks.clear();
  }

  function syncNativeModal() {
    const open=Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]')).some(node=>{
      if(node.hidden||node.closest('[hidden], [aria-hidden="true"], [data-state="closed"]')||!node.getClientRects().length)return false;
      const css=getComputedStyle(node);return css.display!=='none'&&css.visibility!=='hidden';
    });
    if(open===nativeModalOpen)return;
    nativeModalOpen=open;
    // Yield our chrome, not the iframe documents. Keep native portals, backdrop,
    // focus trap and nested dialogs together instead of guessing stacking roots.
    if(open){host?.setAttribute('data-cgww-native-modal','');restoreNativeCloseLocks();releaseMasterSidebar(false);}
    else{host?.removeAttribute('data-cgww-native-modal');ensureMasterSidebar();}
  }

  function syncNativePageRoute() {
    const href=location.href;
    if(nativePageRoute===null){nativePageRoute=href;return;}
    if(nativeModalOpen||href===nativePageRoute)return;
    const previous=nativePageRoute;nativePageRoute=href;
    // Only known identities are aliases. Mode-bearing home URLs must be shown.
    const oldKey=Core.paneKey(previous),nextKey=Core.paneKey(href);
    if(oldKey&&oldKey===nextKey)return;
    const projectKey=value=>{
      const route=Core.newChatUrl(value);if(!route)return null;
      const match=route.match(/\/g\/(g-p-[0-9a-f]{32})(?:-[^/]*)?\/project$/i);
      return match?match[1].toLowerCase():route;
    };
    if(projectKey(previous)&&projectKey(previous)===projectKey(href))return;
    try{const a=new URL(previous),b=new URL(href);if(a.pathname===b.pathname&&a.search===b.search)return;}catch{return;}
    if(!settings.interceptSidebar){setEnabled(false);return;}
    // Native buttons (Settings, search results, project creation) can navigate
    // without an anchor click. Reveal their destination instead of covering it.
    const project=Core.newChatUrl(href);
    if(project&&project!==Core.ORIGIN+'/'){
      if(!openProjectHome(project))setEnabled(false);return;
    }
    const chat=Core.paneUrl(href);
    if(chat){if(!assignToActive(chat,'ChatGPT チャット'))setEnabled(false);return;}
    setEnabled(false);
  }

  // Measure the site's unadjusted placement each time. A separate stylesheet
  // avoids accumulating offsets, touching inline styles or moving React nodes.
  function fitNativeMenus(menus) {
    for(const node of watchedMenus)if(!menus.has(node)){
      menuSizer?.unobserve(node);node.removeAttribute('data-cgww-native-menu-fit');watchedMenus.delete(node);
    }
    if(!menus.size){
      menuFitStyle?.remove();menuFitStyle=null;return;
    }
    if(!menuFitStyle){
      menuFitStyle=document.createElement('style');menuFitStyle.id='cgww-menu-fit';
      document.documentElement.appendChild(menuFitStyle);
    }
    const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
    const gap=4,sizes=[],targets=[],sheet=menuFitStyle.sheet;
    if(!sheet)return;
    while(sheet.cssRules.length)sheet.deleteRule(0);
    // Size first. Changing the height also moves a bottom-anchored popup.
    for(const menu of menus){
      const id=String(targets.length),selector=`[data-cgww-native-menu-fit="${id}"]`;
      if(menu.getAttribute('data-cgww-native-menu-fit')!==id)menu.setAttribute('data-cgww-native-menu-fit',id);
      if(!watchedMenus.has(menu)){watchedMenus.add(menu);menuSizer?.observe(menu);}
      const r=menu.getBoundingClientRect(),css=[];
      if(r.width>width-2*gap)css.push(`min-width:0!important;max-width:${width-2*gap}px!important;overflow-x:auto!important`);
      if(r.height>height-2*gap)css.push(`min-height:0!important;max-height:${height-2*gap}px!important;overflow-y:auto!important`);
      if(css.length)sizes.push(`${selector}{${css.join(';')};box-sizing:border-box!important;overscroll-behavior:contain!important}`);
      targets.push({menu,selector});
    }
    for(const rule of sizes)sheet.insertRule(rule,sheet.cssRules.length);
    // querySelectorAll gives us parent first. Apply each move before
    // measuring its descendants so a submenu never moves twice.
    for(const {menu,selector} of targets){
      const r=menu.getBoundingClientRect();
      const x=Math.max(gap-r.left,Math.min(0,width-gap-r.right));
      const y=Math.max(gap-r.top,Math.min(0,height-gap-r.bottom));
      if(!x&&!y)continue;
      const style=getComputedStyle(menu);
      // Preserve individual translate (often used for centering) and
      // the positioning transform on the portal wrapper.
      const shift=style.translate==='none'?`translate:${x}px ${y}px`:
        `transform:translate(${x}px,${y}px) ${style.transform==='none'?'':style.transform}`;
      sheet.insertRule(`${selector}{${shift}!important}`,sheet.cssRules.length);
    }
  }

  function syncNativeMenus() {
    if(!state.enabled)return;
    syncNativeModal();
    syncNativePageRoute();if(!state.enabled)return;
    const desired=new Map(),menus=new Set();
    const mark=(node,attr)=>{if(!node)return;let attrs=desired.get(node);if(!attrs)desired.set(node,attrs=new Set());attrs.add(attr);};
    const layer=node=>{
      mark(node,'data-cgww-native-menu-layer');
      if(nativeMenuMarks.get(node)?.has('data-cgww-native-menu-position')||getComputedStyle(node).position==='static')mark(node,'data-cgww-native-menu-position');
    };
    for(const menu of document.querySelectorAll('[role="menu"], [data-radix-menu-content], [role="listbox"], [role="tooltip"]')) {
      if(menu.hidden||menu.getAttribute('data-state')==='closed'||!menu.getClientRects().length)continue;
      const css=getComputedStyle(menu);if(css.visibility==='hidden'||css.display==='none')continue;
      // Radix positions its portal wrapper, so elevate that stacking context too.
      // Do not raise arbitrary app roots or rewrite site inline styles.
      const wrapper=menu.closest('[data-radix-popper-content-wrapper]');
      layer(menu);if(wrapper)layer(wrapper);
      if(!nativeModalOpen&&menu.getBoundingClientRect&&!menu.matches('[role="tooltip"]'))menus.add(menu);
      let sidebar=null;
      for(let node=menu.parentElement;node&&node!==document.body&&node!==document.documentElement;node=node.parentElement)if(node.matches(SIDE_NAV))sidebar=node;
      if(sidebar) {
        // A positioned, isolated app shell traps even a maximum-z menu
        // below the board. Let the menu escape without raising the whole app.
        for(let node=sidebar.parentElement;node&&node!==document.body&&node!==document.documentElement;node=node.parentElement){
          const style=getComputedStyle(node);
          if(nativeMenuMarks.get(node)?.has('data-cgww-menu-shell')||style.isolation==='isolate'||style.zIndex!=='auto')
            mark(node,'data-cgww-menu-shell');
        }
        // A non-portaled submenu must escape the pinned sidebar's scroll clip.
        // Only its ancestor chain is relaxed, only while a menu is open.
        for(let node=menu.parentElement;node&&node!==document.body&&node!==document.documentElement;node=node.parentElement) {
          layer(node);mark(node,'data-cgww-native-menu-overflow');
          if(node===sidebar)break;
        }
      }
    }
    for(const [node,attrs] of nativeMenuMarks)for(const attr of attrs)if(!desired.get(node)?.has(attr))node.removeAttribute(attr);
    for(const [node,attrs] of desired)for(const attr of attrs)if(!nativeMenuMarks.get(node)?.has(attr))node.setAttribute(attr,'');
    nativeMenuMarks.clear();for(const [node,attrs] of desired)nativeMenuMarks.set(node,attrs);
    fitNativeMenus(menus);
  }

  function scheduleNativeMenus() {
    if(nativeMenuFrame!==null)return;
    nativeMenuFrame=requestAnimationFrame(()=>{nativeMenuFrame=null;syncNativeMenus();});
  }

  function startNativeMenuWatch() {
    if(nativeMenuObserver||typeof MutationObserver!=='function')return;
    nativePageRoute=location.href;
    nativeMenuStyle=document.createElement('style');nativeMenuStyle.id='cgww-native-menu-layers';
    nativeMenuStyle.textContent='[data-cgww-menu-shell]{isolation:auto!important;z-index:auto!important}#cgww-host[data-cgww-native-modal]{display:none!important}[data-cgww-native-menu-layer][data-cgww-native-menu-layer]{z-index:2147483647!important}[data-cgww-native-menu-position]{position:relative!important}[data-cgww-native-menu-overflow][data-cgww-native-menu-overflow]{overflow:visible!important;contain:none!important}';
    document.documentElement.appendChild(nativeMenuStyle);
    // Run in the mutation microtask: newly mounted submenus must be raised
    // before their first paint, not after a deferred animation frame.
    if(typeof ResizeObserver==='function')menuSizer=new ResizeObserver(scheduleNativeMenus);
    nativeMenuObserver=new MutationObserver(syncNativeMenus);
    nativeMenuObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','role','data-state','aria-expanded','aria-hidden','aria-modal','open']});
    window.addEventListener('resize',scheduleNativeMenus);window.addEventListener('popstate',scheduleNativeMenus);window.addEventListener('hashchange',scheduleNativeMenus);document.addEventListener('transitionend',scheduleNativeMenus,true);
    syncNativeMenus();
  }

  function stopNativeMenuWatch() {
    nativeMenuObserver?.disconnect();nativeMenuObserver=null;
    if(nativeMenuFrame!==null){cancelAnimationFrame(nativeMenuFrame);nativeMenuFrame=null;}
    window.removeEventListener('resize',scheduleNativeMenus);window.removeEventListener('popstate',scheduleNativeMenus);window.removeEventListener('hashchange',scheduleNativeMenus);document.removeEventListener('transitionend',scheduleNativeMenus,true);
    menuSizer?.disconnect();menuSizer=null;fitNativeMenus(new Set());
    clearNativeMenuMarks();nativeMenuStyle?.remove();nativeMenuStyle=null;
    nativeModalOpen=false;nativePageRoute=null;host?.removeAttribute('data-cgww-native-modal');
  }

  function tagEmbeddedNavigation(frame) {
    if (!settings.hideFrameSidebar || frame._cgwwClosed) return;
    try {
      const doc = frame.contentDocument;
      if (!doc || frame.contentWindow.location.origin !== Core.ORIGIN) return;
      if(frame._cgwwNavGeometry?.doc!==doc){frame._cgwwNavGeometry?.observer.disconnect();frame._cgwwNavGeometry=null;}
      if(!frame._cgwwNavGeometry){
        // Read the browser's completed layout, not getBoundingClientRect in a
        // mutation callback. Forced style resolution there can attribute a
        // site's native CSS deprecation warning to this extension's Errors UI.
        // The browser still emits the original warning; no logs are filtered.
        const pending=new Set();
        const observer=new frame.contentWindow.IntersectionObserver(entries=>{
          if(frame._cgwwClosed||!settings.hideFrameSidebar||frame.contentDocument!==doc){observer.disconnect();pending.clear();return;}
          for(const entry of entries){
            const node=entry.target;observer.unobserve(node);pending.delete(node);
            if(!node.isConnected||node.ownerDocument!==doc||!entry.rootBounds)continue;
            const r=entry.boundingClientRect,frameWidth=entry.rootBounds.width,frameHeight=entry.rootBounds.height;
            // Geometry fallback: a tall, narrow, left-docked navigation rail.
            if(r.left<=100&&r.width>=30&&r.width<Math.min(520,Math.max(320,frameWidth*.85))&&
               r.height>=Math.min(220,frameHeight*.45)&&r.height>r.width*1.2&&
               node.getAttribute('data-cgww-embedded-nav')!=='true')node.setAttribute('data-cgww-embedded-nav','true');
          }
        },{root:doc});
        frame._cgwwNavGeometry={doc,observer,pending};
      }
      const {observer,pending}=frame._cgwwNavGeometry;
      for(const node of pending)if(!node.isConnected){observer.unobserve(node);pending.delete(node);}
      for(const node of doc.querySelectorAll('aside, nav, [role="navigation"], [data-testid="sidebar"], [data-app-navigation-rail]')){
        if(node.getAttribute('data-cgww-embedded-nav')==='true'||pending.has(node))continue;
        pending.add(node);observer.observe(node);
      }
    } catch { /* same-origin frames only */ }
  }

  function ensureMasterSidebar(userInitiated=false) {
    lockNativeSidebarClose();
    if(nativeModalOpen){releaseMasterSidebar(false);return;}
    if(!state.enabled){releaseMasterSidebar();return;}
    pinMasterSidebar();
    if(!sidebarRegionHidden){if(!measureNativeSidebar())tryExpandNativeSidebar(userInitiated);else pendingOpener=null;}
    updateGeometry();
  }

  function syncSplitPane(pane,doc,route) {
    if(!pane)return false;
    let value=splitWidths.get(pane),changed=false;
    if(value&&!value.doc&&!value.route){value.doc=doc;value.route=route;}
    if(!value||value.doc!==doc||value.route!==route){value={doc,route,detected:false,manual:null,width:null};splitWidths.set(pane,value);changed=true;}
    const detected=Layout?.splitPanelOpen?.(doc)===true;
    if(value.detected!==detected){
      if(!detected){value.manual=null;value.width=null;}
      value.detected=detected;changed=true;
    }
    return changed;
  }
  function isSplitWide(pane) {const v=splitWidths.get(pane);return !!v&&(v.manual??v.detected);}
  function toggleSplitWidth(pane) {
    let v=splitWidths.get(pane);
    if(!v){v={doc:null,route:null,detected:false,manual:null,width:null};splitWidths.set(pane,v);}
    v.manual=!isSplitWide(pane);v.width=null;applyColumnWidths();scheduleContentLayout();
  }
  function resizeSplitWidth(pane,width) {
    if(!isSplitWide(pane))return false;
    splitWidths.get(pane).width=Core.boundedNumber(width,1100,320,2400);return true;
  }
  function getPaneWidth(pane) {
    const base=getBasePaneWidth(pane);
    if(pane.folded||!isSplitWide(pane))return base;
    const v=splitWidths.get(pane);
    return v.width??Math.max(base,Math.min(1800,Math.max(1100,scroller?.clientWidth||window.innerWidth-40-sidebarWidth())));
  }
  function getBasePaneWidth(pane) {
    if(pane.folded)return 32;
    if (settings.equalizeColumns) {
      const visibleCount = state.panes.filter(p => p.visible&&!p.folded).length;
      const foldedWidth=state.panes.filter(p=>p.visible&&p.folded).length*40;
      return Core.calculateEqualWidth((scroller?.clientWidth||0)-foldedWidth, visibleCount, originalMaxWidth);
    }
    if(pane.autoWidth===true||(pane.autoWidth===undefined&&settings.nativePaneWidth&&(!pane.width||pane.width===620||pane.width===Core.DEFAULTS.paneWidth)))return contentWidthDetected?originalMaxWidth:Core.DEFAULTS.paneWidth;
    return Core.boundedNumber(pane.width, settings.paneWidth, 320, originalMaxWidth);
  }

  function updateSpineTitle(label,title) {
    if(label.textContent===title)return;
    // Keep each emoji sequence together and center it independently of vertical font metrics.
    const parts=title.split(/(\p{RGI_Emoji})/v);
    if(parts.length===1){label.textContent=title;return;}
    label.replaceChildren(...parts.map((part,i)=>i%2 ? create('span','spine-emoji',part) : part));
  }

  function applyColumnWidths() {
    if (!scroller) return;
    for (const pane of state.panes) {
      const entry = paneNodes.get(pane.id);
      if (entry) {
        entry.root.style.width = `${getPaneWidth(pane)}px`;
        if(entry.wideButton){const wide=isSplitWide(pane);entry.wideButton.setAttribute('aria-pressed',String(wide));entry.wideButton.setAttribute('aria-label',wide?'この列の幅を戻す':'この列を広げる');entry.wideButton.title=wide?'一時拡張を解除':'レビュー・分割画面用にこの列だけ広げる';}
        entry.root.classList.toggle('folded',pane.folded===true);
        if(entry.restoreButton)entry.restoreButton.hidden=!pane.folded;
        if(entry.foldedGrip)entry.foldedGrip.hidden=!pane.folded;
        if(entry.foldedCloseButton){entry.foldedCloseButton.hidden=!pane.folded;entry.foldedCloseButton.setAttribute('aria-label',`${pane.title} の縮小タブを閉じる`);}
        if(entry.foldButton)entry.foldButton.setAttribute('aria-expanded',String(!pane.folded));
        if(entry.spine){
          entry.spine.setAttribute('aria-label',`分割タブ: ${pane.title} を${pane.folded?'展開':'折りたたむ'}`);
          entry.spine.setAttribute('aria-expanded',String(!pane.folded));
          if(pane.folded)updateSpineTitle(entry.spine.firstChild,pane.title);
        }
      }
    }
    if (equalButton) { equalButton.textContent = settings.equalizeColumns ? '等分: ON' : '等分: OFF'; equalButton.setAttribute('aria-pressed',String(settings.equalizeColumns)); }
    if(settingsInputs?.widthInput){settingsInputs.widthInput.disabled=settings.equalizeColumns;settingsInputs.widthInput.value=String(settings.equalizeColumns?getPaneWidth(state.panes.find(p=>p.visible)||{}):settings.paneWidth);}
    if (settingsInputs?.equalInput) settingsInputs.equalInput.checked = settings.equalizeColumns;
  }

  function setEqualize(enabled) {
    settings.equalizeColumns = Boolean(enabled);
    applyColumnWidths(); savePrefs(); safeSave();
    setStatus(settings.equalizeColumns ? '表示中の列を等幅にしました。ウィンドウサイズに自動追従します（iframeの再読込なし）。' : '手動の列幅に戻しました（iframeの再読込なし）。');
  }

  function safeSave() {
    if(initializing||restoringWorkspace)return;
    try {
      if(!workspaceId)workspaceId=newId();
      const snapshot={savedAt:Date.now(),
        schemaVersion:2,workspaceId,settings,
        closedPanes: closedPanes.map(({url,title,width,newChat,autoWidth,titleMode})=>({url,title,width,titleMode,...(typeof autoWidth==='boolean'?{autoWidth}:{}),...(newChat?{newChat:true}:{})})),
        enabled: state.enabled,
        activeUrl: state.panes.find(p => p.id === state.activeId)?.url || null,
        activeIndex:state.panes.findIndex(p=>p.id===state.activeId), overlayPosition,
        panes: state.panes.map(p => ({ id:p.id, ...(p.folded?{folded:true}:{}), ...(typeof p.autoWidth==='boolean'?{autoWidth:p.autoWidth}:{}), ...(typeof p.draft==='string'?{draft:p.draft}:{}), ...(p.draftBackups?.length?{draftBackups:[...p.draftBackups]}:{}), url: p.url, title: p.title, titleMode:p.titleMode, ...(p.branchSource?{branchSource:p.branchSource,branchOrigin:p.branchOrigin}:{}), width: p.width, visible: p.visible, ...(p.newChat ? {newChat:true} : {}) }))
      };
      try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(snapshot));}
      catch{setStatus('このタブ内の保存に失敗しました。再起動用の保存は継続します。',true);}
      pendingSnapshot=snapshot;if(durableToken)void flushWorkspace();else{saveProblem=true;updateRecoveryUI();}return snapshot;
    } catch { setStatus('このタブの状態を保存できませんでした。', true); }
  }

  function durableRequest(message) {
    return new Promise((resolve,reject)=>{
      if(!chrome.runtime?.sendMessage){reject(Error('Storage unavailable'));return;}
      const timeout=typeof setTimeout==='function'?setTimeout(()=>reject(Error('Storage timeout')),10000):null;
      chrome.runtime.sendMessage({type:'CGWW_WORKSPACE',...message},result=>{
        if(timeout!==null)clearTimeout(timeout);
        if(chrome.runtime.lastError||!result?.ok)reject(Error('Storage unavailable'));else resolve(result);
      });
    });
  }

  function updateRecoveryUI() {
    if(saveBadge){saveBadge.hidden=!saveProblem&&!pendingSnapshot&&!saveInFlight;saveBadge.textContent=saveProblem?'未保存・再試行':'保存中…';saveBadge.disabled=saveInFlight;}
    if(undoButton)undoButton.hidden=!lastClosed||Date.now()>lastClosed.expires;
    if(restoreBadge)restoreBadge.hidden=!autoRestored;
  }

  function flushWorkspace() {
    if(savePromise)return savePromise;
    if(!durableToken){saveProblem=true;updateRecoveryUI();return Promise.resolve(false);}
    if(!pendingSnapshot){saveProblem=false;updateRecoveryUI();return Promise.resolve(true);}
    saveInFlight=true;updateRecoveryUI();
    savePromise=(async()=>{
      try{while(pendingSnapshot){const snapshot=pendingSnapshot;
        await durableRequest({action:'save',id:workspaceId,token:durableToken,sequence:++saveSequence,snapshot});
        if(pendingSnapshot===snapshot)pendingSnapshot=null;
      }saveProblem=false;return true;}
      catch{saveProblem=true;setStatus('未保存です。最新状態を保持しています。「未保存・再試行」で再試行できます。',true);return false;}
      finally{saveInFlight=false;savePromise=null;updateRecoveryUI();}
    })();return savePromise;
  }

  async function retryWorkspaceSave() {
    if(saveInFlight)return flushWorkspace();
    try{if(saveProblem||!durableToken){const claim=await durableRequest({action:'load',id:workspaceId});workspaceId=claim.id;durableToken=claim.token;}
      captureDrafts();return await flushWorkspace();
    }catch{saveProblem=true;updateRecoveryUI();return false;}
  }

  function mergeGroupPanes(snapshot) {
    const incoming=Core.restoreWorkspacePanes(snapshot.panes,newId),used=new Set(state.panes.map(p=>p.id)),plans=[];
    if(pendingClose())used.add(lastClosed.pane.id);
    for(const saved of incoming){
      const key=Core.paneKey(saved.url);
      const existing=saved.branchSource?state.panes.find(p=>p.branchSource&&Core.conversationKey(p.branchOrigin)===Core.conversationKey(saved.branchOrigin)):key?findConversation(saved.url):state.panes.find(p=>p.id===saved.id&&(saved.newChat||(!Core.paneKey(p.url)&&p.url===saved.url)));
      const held=pendingClose()?.pane;
      const retained=!existing&&(key&&!saved.branchSource?findRetainedConversation(saved.url):
        held?.id===saved.id&&held.url===saved.url&&held.branchSource===saved.branchSource?held:null);
      if(existing||retained){plans.push({saved,pane:existing||retained,existing:true,retained:!!retained});continue;}
      const pane={...saved};if(used.has(pane.id))pane.id=newId();used.add(pane.id);plans.push({saved,pane,existing:false});
    }
    if(state.panes.length+plans.filter(x=>!x.existing||x.retained).length>200)throw Error('200列の上限です。現在のタブは変更していません。');
    for(const {saved,pane,existing,retained} of plans){
      if(retained)resumeClosedPane();
      if(!existing&&saved.branchSource)pane.branchSource=plans.find(x=>x.saved.id===saved.branchSource)?.pane.id||saved.branchSource;
      if(existing){
        // Never replace a live document or its current input with an older snapshot.
        const backups=[...(pane.draftBackups||[]),...(saved.draftBackups||[]),saved.draft].filter(x=>typeof x==='string'&&x&&x!==pane.draft);
        if(backups.length)pane.draftBackups=[...new Set(backups)];
        if(saved.visible){pane.visible=true;pane.folded=false;}
      }else state.panes.push(pane);
    }
    // Resolve every branch source before deciding which new panes can wait.
    for(const {pane,existing} of plans){
      if(!existing)deferRestoredPane(pane);
      renderPane(pane);
    }
    // A group can reference a source already present but absent from its own list.
    for(const pane of state.panes){
      if(deferredRestoredPanes.has(pane)&&state.panes.some(other=>other.branchSource===pane.id))renderPane(pane);
    }
    const selected=plans[Core.restoredActiveIndex(snapshot,incoming)]?.pane;
    if(selected)state.activeId=selected.id;
    syncPaneOrder();applyColumnWidths();markActive();syncOverlay();safeSave();
    return plans;
  }

  async function restoreNamedGroup(id) {
    if(switching)return false;
    if(!confirm('現在のタブと入力を保持し、グループにある不足分だけ追加します。同じ会話は既存の列を利用します。続けますか？'))return false;
    switching=true;
    try{
      captureDrafts();if(!await flushWorkspace())return false;
      const {snapshot}=await durableRequest({action:'readGroup',id});if(!snapshot)throw Error('グループが見つかりません。');
      captureDrafts();if(!await flushWorkspace())return false;
      mergeGroupPanes(snapshot);
      if(!await flushWorkspace()){setStatus('タブは保持していますが復元後の保存を確認できません。未保存・再試行を使ってください。',true);return false;}
      setStatus('グループを復元しました。同じ会話は既存の列を利用しています。');return true;
    }catch(e){setStatus(e.message||'復元できませんでした。現在のタブを保持しています。',true);return false;}
    finally{switching=false;}
  }

  async function switchWorkspace(id=null,group=false) {
    if(group)return restoreNamedGroup(id);
    if(switching)return false;
    if(!confirm('現在の作業を保存して切り替えます。添付ファイル・生成中の処理は復元できません。キャンセルすると現在の作業を続けられます。'))return false;
    switching=true;
    try{
      captureDrafts();if(!await flushWorkspace())return false;
      const result=id?await durableRequest({action:group?'readGroup':'read',id}):{snapshot:{schemaVersion:2,workspaceId:newId(),enabled:true,settings,panes:[],closedPanes:[],savedAt:Date.now()}};
      if(!result.snapshot)throw Error('Missing workspace');
      // Capture edits made while the read/save was pending; no await after final save.
      captureDrafts();if(!await flushWorkspace())return false;
      restoringWorkspace=true;sessionStorage.setItem(SESSION_KEY,JSON.stringify(result.snapshot));location.reload();return true;
    }catch{restoringWorkspace=false;safeSave();setStatus('切替できませんでした。現在の作業を保持しています。',true);return false;}
    finally{switching=false;}
  }

  async function saveNamedGroup() {
    if(switching)return;
    const name=menuControls.groupName.value.trim();
    if(!name||name.normalize('NFKC').length>100){menuControls.groupStatus.textContent='グループ名を1〜100文字で入力してください。';menuControls.groupName.focus();return;}
    switching=true;menuControls.groupSave.disabled=true;
    try{
      const snapshot=captureDrafts();
      if(!snapshot||!await flushWorkspace())throw Error('Save failed');
      const result=await durableRequest({action:'saveGroup',id:workspaceId,token:durableToken,name,snapshot});
      menuControls.groupStatus.textContent=`「${result.name}」を保存しました。現在のタブはそのままです。`;
      await showSavedWorkspaces();
    }catch{menuControls.groupStatus.textContent='保存を確認できませんでした。現在のタブは保持しています。一覧を再表示して保存結果を確認してください。';}
    finally{switching=false;menuControls.groupSave.disabled=false;}
  }

  async function showSavedWorkspaces() {
    const list=menuControls.savedList;list.replaceChildren();
    try{const result=await durableRequest({action:'list'});
      for(const item of result.items.filter(item=>item.id!==workspaceId)){
        const restore=button(`${item.title} (${item.count}タブ)${item.group?'':'・以前の作業'}`,`保存済みタブグループを復元：${new Date(item.savedAt).toLocaleString()}`,async()=>{
          await switchWorkspace(item.id,item.group);
        });restore.className='saved-group';restore.style.whiteSpace='nowrap';list.appendChild(restore);
      }
      if(!list.children.length)list.appendChild(create('p','','保存済みタブグループはありません。'));
    }catch{list.appendChild(create('p','','保存済みタブグループを読み込めませんでした。'));}
  }

  async function savePrefs() {
    try { await chrome.storage.local.set({ [PREF_KEY]: settings }); }
    catch { setStatus('設定保存に失敗しました。', true); }
  }

  function create(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === 'string') el.textContent = text;
    return el;
  }

  let controlTooltip=null,tooltipOwner=null;
  function hideControlTooltip(){if(controlTooltip)controlTooltip.hidden=true;tooltipOwner=null;}
  function showControlTooltip(control){
    const text=control.title;if(!shadow||!text||control.disabled)return;
    if(!controlTooltip){controlTooltip=create('div','control-tooltip');controlTooltip.setAttribute('role','tooltip');shadow.appendChild(controlTooltip);}
    tooltipOwner=control;controlTooltip.textContent=text;controlTooltip.hidden=false;
    const rect=control.getBoundingClientRect(),tip=controlTooltip.getBoundingClientRect();
    const left=rect.left<60?rect.right+8:rect.left;
    controlTooltip.style.left=Math.max(8,Math.min(left,window.innerWidth-tip.width-8))+'px';
    controlTooltip.style.top=Math.max(8,Math.min(rect.bottom+6,window.innerHeight-tip.height-8))+'px';
  }
  function button(text, tooltip, action, className = '') {
    const el = create('button', className, text);
    el.type = 'button';
    el.title = tooltip;
    el.addEventListener('click', action);
    el.addEventListener('pointerenter',()=>showControlTooltip(el));el.addEventListener('focus',()=>showControlTooltip(el));
    for(const type of ['pointerleave','blur','click'])el.addEventListener(type,()=>{if(tooltipOwner===el)hideControlTooltip();});
    return el;
  }

  function makeUI() {
    host = document.createElement('div'); host.id = 'cgww-host';
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host{all:initial;display:contents;pointer-events:none}*,*::before,*::after{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}
      button:focus-visible,input:focus-visible{outline:2px solid #448af0;outline-offset:1px}
      .control-tooltip{position:fixed;z-index:2147483647;max-width:min(280px,calc(100vw - 16px));padding:7px 10px;border-radius:6px;background:#182536;color:#fff;border:1px solid #64748b;font:12px/1.5 system-ui;white-space:normal;overflow-wrap:anywhere;pointer-events:none}
      .overlay{position:fixed;z-index:2147483646;display:flex;flex-wrap:wrap;max-width:calc(100vw - 20px);align-items:center;gap:2px;padding:3px;border:1px solid #aebdcd;border-radius:7px;background:#f8fafc;color:#344b61;font:12px system-ui;pointer-events:auto}
      .overlay button{min-height:28px;max-width:100%;border:1px solid transparent;border-radius:4px;background:transparent;color:inherit;padding:0 7px;white-space:nowrap}
      .overlay button:hover{background:#e5edf5;border-color:#cad6e1}.overlay .overlay-grip{width:20px;padding:0;cursor:move;touch-action:none}
      .overlay-menu{position:fixed;z-index:2147483647;width:300px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);overflow:auto;border:1px solid #aebdcd;border-radius:8px;background:#fff;color:#243b51;padding:12px;font:12px/1.5 system-ui;pointer-events:auto}
      [hidden]{display:none!important}.overlay-menu h3{font-size:13px;margin:0}.overlay-menu .menu-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px}
      .sidebar-resize{position:fixed;top:0;bottom:0;width:7px;z-index:2147483647;cursor:col-resize;touch-action:none;pointer-events:auto;background:transparent}.sidebar-resize:hover{background:#4c91df66}.sidebar-resize[aria-disabled=true]{cursor:default;pointer-events:none}.overlay-menu .menu-row{display:flex;align-items:center;gap:6px;margin-top:9px}.overlay-menu label{flex:1}.parked-title{flex:1;min-width:0;overflow-wrap:anywhere}.overlay-menu input[type=text]{min-width:0;width:100%;flex:1}.overlay-menu h3{margin-top:12px}.overlay-menu button,.overlay-menu input,.overlay-menu select{font:inherit;color:inherit;min-height:30px;border:1px solid #c8d3df;border-radius:5px;background:#f8fafc;padding:4px 7px}.overlay-menu button:hover{background:#e5edf5}.overlay-menu input[type=number]{width:76px}.overlay-menu input[type=checkbox]{min-height:0;accent-color:#347ed5}.overlay-menu select{min-width:0;flex:1;max-width:205px}.overlay-menu :disabled{opacity:.5;cursor:default}.overlay-note{font-size:10px;color:#62748a;margin:8px 0 0}
      .overlay{gap:4px;padding:5px;border-radius:9px}.overlay button{min-height:32px;padding:0 8px}.overlay-menu{padding:14px;border-radius:10px}.overlay-menu .menu-heading{padding-bottom:12px;border-bottom:1px solid #e0e6ed}.menu-section{padding:8px 0 14px;border-bottom:1px solid #e0e6ed}.overlay-menu h3{margin:4px 0 10px}.overlay-menu .menu-row{flex-wrap:wrap}.overlay-menu .tab-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;padding:9px 8px;margin:3px 0;border-radius:7px}.tab-row.selected{background:#e7f0fc}.tab-row .parked-title{grid-column:1;min-width:0;overflow-wrap:anywhere;line-height:1.5;font-weight:500}.tab-row .tab-state{grid-column:1;max-width:none;font-size:11px}.tab-row button{grid-column:2;min-width:36px}.tab-row button:nth-child(3){grid-row:1}.tab-row button:nth-child(4){grid-row:2}.saved-groups{display:grid;gap:6px;margin-top:8px}.overlay-menu .saved-group{width:100%;text-align:left;padding:10px;overflow-wrap:anywhere;line-height:1.5}.overlay-menu .saved-group{min-height:50px;overflow:hidden;text-overflow:ellipsis}.group-save-details{margin-top:12px}.group-save-details summary{cursor:pointer;padding:8px 0}.display-settings{margin-top:14px;border:1px solid #dce4ed;border-radius:8px;padding:10px}.display-settings summary{cursor:pointer;font-weight:600;min-height:28px;line-height:28px}.display-settings summary:focus-visible{outline:2px solid #448af0}.overlay-menu .menu-row input[type=text]{flex:1 1 120px}.overlay-menu .menu-row label{flex:1 1 90px}.overlay-menu .menu-row button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
      .overlay{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin;white-space:nowrap;font-size:12px;height:48px;min-height:48px}.overlay::-webkit-scrollbar{height:6px}.overlay>button{flex:none}.overlay.docked{border:0;border-bottom:1px solid #e5e7eb;border-radius:0;background:#fff;gap:2px;padding:4px 6px}.overlay.docked .overlay-grip{display:none}.overlay.docked button{padding:0 5px}.overlay-menu.docked{max-width:none;border:0;border-right:1px solid #e5e7eb;border-radius:0;padding:16px 12px;background:#fff;font:15px/1.5 system-ui}.overlay-menu .tab-row{grid-template-columns:minmax(0,1fr) 30px;grid-template-rows:24px 16px;gap:0 8px;padding:5px 8px;min-height:50px;margin:2px 0}.overlay-menu .tab-row .parked-title{grid-row:1;grid-column:1;display:block;text-align:left;padding:0;min-height:0;border:0;background:transparent;font-size:15px;line-height:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.overlay-menu .tab-row .tab-state{grid-row:2;grid-column:1;font-size:10px;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.overlay-menu .tab-row .tab-toggle{grid-column:2;grid-row:1 / 3;align-self:center;min-width:30px;min-height:30px;padding:0;font-size:17px;border-color:#d6dee8;background:transparent}.overlay-menu .tab-row .parked-title:hover{color:#175caa;background:transparent}.overlay-menu h3{font-size:15px}.overlay-menu .overlay-note{font-size:12px;color:#667085}.overlay-menu .menu-heading h3{font-size:16px}
      .overlay-menu .tab-row{grid-template-rows:30px;min-height:38px;padding:4px 6px}.overlay-menu .tab-row .parked-title{line-height:30px}.overlay-menu .tab-row .tab-toggle{grid-row:1;min-height:28px;height:28px}.sr-only{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important}.group-save-form{margin-top:8px}.group-save-form[hidden]{display:none!important}
      .overlay.docked{width:40px;max-width:40px;height:100dvh;min-height:0;flex-direction:column;align-items:center;gap:4px;padding:4px 2px;overflow-x:hidden;overflow-y:auto;border:0;border-right:1px solid #e5e7eb;z-index:2147483647}
      .overlay.docked>button{width:36px;min-width:36px;height:36px;min-height:36px;padding:0;font-size:0;flex:none}
      .overlay.docked>button::before{font:18px/1 system-ui}.overlay .overlay-launcher::before{content:'☰'}.overlay .overlay-add::before{content:'+'}.overlay .overlay-sidebar::before{content:'▥'}.overlay .overlay-view::before{content:'↗'}.overlay .overlay-save::before{content:'!'}.overlay .overlay-undo::before{content:'↶'}.overlay .overlay-fold-all::before{content:'⊟'}
      .overlay.docked button[aria-pressed=true]{background:#e7f0fc;border-color:#aebdcd}.overlay-menu.docked{z-index:2147483646}

      .overlay.docked .overlay-view{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}.overlay.docked .overlay-view::after{content:'メイン';font:9px/10px system-ui;color:inherit}.menu-main{width:100%;margin:10px 0 0;text-align:left;white-space:normal;overflow-wrap:anywhere}
      .overlay-options{margin-top:auto!important}.overlay.docked :is(.overlay-launcher,.overlay-sidebar,.overlay-add,.overlay-view,.overlay-options)::before{content:"";display:inline-block;width:20px;height:20px;background:currentColor;mask-position:center;mask-repeat:no-repeat;mask-size:contain}
      .overlay .overlay-launcher::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%225%22%20y%3D%226%22%20width%3D%2215%22%20height%3D%2214%22%20rx%3D%222%22%2F%3E%3Cpath%20d%3D%22M3%2016V4a1%201%200%200%201%201-1h12%22%2F%3E%3C%2Fsvg%3E")}
      .overlay .overlay-sidebar::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%223%22%20y%3D%224%22%20width%3D%2218%22%20height%3D%2216%22%20rx%3D%222%22%2F%3E%3Cpath%20d%3D%22M9%204v16m7-12-4%204%204%204%22%2F%3E%3C%2Fsvg%3E")}
      .overlay .overlay-add::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M12%205v14M5%2012h14%22%2F%3E%3C%2Fsvg%3E")}
      .overlay .overlay-view::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%223%22%20y%3D%224%22%20width%3D%2218%22%20height%3D%2216%22%20rx%3D%222%22%2F%3E%3Cpath%20d%3D%22M3%208h18%22%2F%3E%3C%2Fsvg%3E")}
      .overlay .overlay-options::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m10%203-1%203-3%201-2%203%202%202-1%203%202%203%203-1%202%203%203-1%201-3%203-1%201-3-2-2%201-3-3-2-3%201-2-3z%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%223%22%2F%3E%3C%2Fsvg%3E")}
      .pane-link::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m10%2013%204-4m-6%207-2%202a4%204%200%200%201-6-6l5-5a4%204%200%200%201%206%200m2%201%202-2a4%204%200%200%201%206%206l-5%205a4%204%200%200%201-6%200%22%20transform%3D%22translate%282%200%29%20scale%28.85%29%22%2F%3E%3C%2Fsvg%3E")}
      .pane-more::before{content:"";mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Ccircle%20cx%3D%225%22%20cy%3D%2212%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%2219%22%20cy%3D%2212%22%20r%3D%221%22%2F%3E%3C%2Fsvg%3E")}
      .pane-branch{font-size:0!important}.pane-branch::before{content:"";display:inline-block;width:16px;height:16px;background:currentColor;mask-position:center;mask-repeat:no-repeat;mask-size:contain;mask-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M6%203v12M18%209a9%209%200%200%201-9%209%22%2F%3E%3Ccircle%20cx%3D%226%22%20cy%3D%2218%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%2218%22%20cy%3D%226%22%20r%3D%223%22%2F%3E%3C%2Fsvg%3E")}
      .overlay-sidebar[aria-pressed=false]::before{transform:scaleX(-1)}.pane-link,.pane-more{font-size:0!important}.pane-link::before,.pane-more::before{display:inline-block;width:16px;height:16px;background:currentColor;mask-size:contain;mask-repeat:no-repeat}.overlay-options{flex-shrink:0}
      .board{position:fixed;inset:0 0 0 auto;z-index:2147483645;display:flex;flex-direction:column;background:#e9eef4;color:#1c3048;font:12px system-ui;pointer-events:auto}
      .board[hidden],.launcher[hidden],.pane[hidden],.hintbar[hidden]{display:none!important}
      .board::before{content:"";position:absolute;left:0;top:0;bottom:0;width:1px;background:#879bb3;z-index:4;pointer-events:none}
      .scroller{flex:1;min-height:0;display:flex;gap:4px;padding:4px;overflow-x:auto;overflow-y:hidden;background:#dfe6ef;scroll-snap-type:x proximity}
      .pane{position:relative;flex:none;min-width:320px;display:flex;flex-direction:column;height:100%;border:1px solid #aebdcd;border-radius:8px;overflow:hidden;background:#fff;scroll-snap-align:start}
      .tab-state{font-size:11px;color:#52657a;max-width:100px}.pane-restore{position:relative;flex:0 0 32px;align-self:stretch;width:100%;height:32px;min-width:0;margin:0;padding:0;display:flex;align-items:center;justify-content:center;border:0;border-bottom:1px solid #aebdcd;border-radius:0;background:#e5edf5;color:#243b51;cursor:pointer}.pane-restore:hover{background:#d5e3f0}.pane-restore:focus-visible{outline:2px solid #347ed5;outline-offset:-3px}.pane-spine{position:absolute;left:0;top:0;bottom:0;width:8px;padding:0;border:0;background:#e5edf5;z-index:2;cursor:pointer}.spine-title{display:none}.pane-spine:focus-visible{outline:2px solid #347ed5;outline-offset:-2px}.pane:not(.folded){padding-left:8px}.pane.folded{min-width:32px;padding:0}.pane.folded .pane-head,.pane.folded .pane-main,.pane.folded .branch-notice,.pane.folded .resize{display:none}.pane.folded .pane-spine{top:64px;bottom:32px;width:100%;overflow:hidden;display:flex;align-items:center;justify-content:center}
      .pane.folded .spine-title{display:block;max-height:100%;padding:8px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;writing-mode:vertical-rl;text-orientation:mixed;font:13px/20px system-ui;color:#243b51}
      .spine-emoji{display:inline-flex;writing-mode:horizontal-tb;align-items:center;justify-content:center;width:20px;height:16px;line-height:1}
      .pane.active{outline:2px solid #347ed5;outline-offset:-2px}.pane.dragging{opacity:.65}.pane.drop-before::before,.pane.drop-after::after{content:"";position:absolute;top:32px;bottom:0;width:4px;background:#1684ed;z-index:3;pointer-events:none}.pane.drop-before::before{left:0}.pane.drop-after::after{right:0}
      .pane-folded-grip{flex:0 0 32px;width:100%;height:32px;min-height:32px;padding:0;border:0;border-bottom:1px solid #aebdcd;border-radius:0;background:#e5edf5;color:#243b51;cursor:grab;font:16px system-ui}.pane-folded-grip:active{cursor:grabbing}.pane-folded-grip:hover{background:#d5e3f0}.pane-folded-grip:focus-visible{outline:2px solid #347ed5;outline-offset:-3px}
      .pane-folded-close{position:absolute;bottom:0;left:0;z-index:3;width:100%;height:32px;padding:0;border:0;border-top:1px solid #aebdcd;border-radius:0;background:#e5edf5;color:#526579;cursor:pointer}.pane-folded-close:hover{background:#fbe4e4;color:#a52222}.pane-folded-close:focus-visible{outline:2px solid #347ed5;outline-offset:-3px}
      .pane-head{height:32px;min-height:32px;box-sizing:border-box;display:flex;align-items:center;gap:3px;padding:3px 5px;border-bottom:1px solid #e0e6ed;background:#fff}
      .pane-control{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;height:24px;min-width:24px;padding:0 5px;border:1px solid transparent;border-radius:4px;background:transparent;color:#526579;font-size:12px;line-height:1;vertical-align:middle}
      .pane-control:hover{border-color:#d7e1eb;background:#edf2f7;color:#243b51}.pane-control:active{background:#dfe8f1}
      .drag-grip{width:24px;padding:0;cursor:grab;font-size:14px}.drag-grip:active{cursor:grabbing}
      .pane-close{width:24px;padding:0;font-size:20px;font-weight:400}.pane-close:hover{border-color:#e5c5c5;background:#fff0f0;color:#a33131}
      .pane-index{flex:none;font-size:10px;color:#497198;padding:2px}.pane-title{flex:1;min-width:45px;width:50px;height:24px;padding:2px 3px;border:1px solid transparent;border-radius:4px;font-size:12px;color:#243b51}.pane-title:focus{border-color:#8dabcb}
      .pane-status{font-size:10px;flex:none;color:#8192a3;cursor:help}.pane-status[data-state=loaded]{color:#3e8b6a}.pane-status[data-state=warning]{color:#b46825}
      .branch-notice{padding:8px 12px;background:#fff4d6;color:#654b12;font-size:12px;line-height:1.6;overflow-wrap:anywhere}.branch-notice[hidden]{display:none}.pane-main{position:relative;flex:1;min-height:0;background:#fff}iframe{display:block;width:100%;height:100%;border:0;background:#fff}.empty{padding:24px 15px;line-height:1.8;color:#62748a;text-align:center}
      .resize{position:absolute;right:0;top:32px;bottom:0;width:5px;cursor:ew-resize;background:transparent;z-index:1}.resize:hover{background:#4c91df88}
      .hintbar{position:absolute;bottom:10px;left:10px;right:10px;z-index:4;padding:7px 10px;border:1px solid #c4d3e2;border-radius:7px;background:#f8fbffff;pointer-events:none;font-size:11px;color:#45617d}.flash.warning{color:#a94f29}
    `;
    shadow.appendChild(style);
    window.addEventListener('resize',hideControlTooltip);document.addEventListener('scroll',hideControlTooltip,true);document.addEventListener('keydown',event=>{if(event.key==='Escape')hideControlTooltip();});
    panel = create('section', 'board'); panel.hidden = true; panel.setAttribute('role','region'); panel.setAttribute('aria-label','ChatGPT 横並びワークスペース');
    scroller=create('main','scroller');panel.appendChild(scroller);
    const hintbar=create('div','hintbar');hintbar.hidden=true;hintbar.setAttribute('role','status');flashNode=create('span','flash','ドラッグで列を移動。Alt+←/→でも並べ替えできます。');hintbar.appendChild(flashNode);panel.appendChild(hintbar);
    shadow.appendChild(panel);makeSidebarResize();makeOverlay();document.documentElement.appendChild(host);
    originalMaxWidth=readOriginalMaxWidth();
    if(Layout&&typeof MutationObserver==='function'){contentLayoutObserver=new MutationObserver(scheduleContentLayout);contentLayoutObserver.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});}
    window.addEventListener('resize',scheduleContentLayout);
    document.addEventListener('load',event=>{if(event.target?.tagName==='LINK'&&/\bstylesheet\b/i.test(event.target.rel||''))scheduleContentLayout();},true);
    updateGeometry();applyColumnWidths();
    if(typeof ResizeObserver==='function'){geometryObserver=new ResizeObserver(()=>applyColumnWidths());geometryObserver.observe(scroller);}else window.addEventListener('resize',applyColumnWidths);
  }

  function closeOverlay(restoreFocus=true) {
    if(!overlayMenu||overlayMenu.hidden)return;
    overlayMenu.hidden=true;launcher.setAttribute('aria-expanded','false');if(restoreFocus)launcher.focus();placeOverlay();
  }

  let returnHost=null,returnRoot=null,returnObserver=null;
  function returnTargetVisible(element) {
    if(!element)return false;
    const rect=element.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0||rect.bottom<=0||rect.top>=window.innerHeight)return false;
    for(let node=element;node;node=node.parentElement){
      if(node.hidden||node.inert||node.getAttribute?.('aria-hidden')==='true')return false;
      const css=typeof getComputedStyle==='function'?getComputedStyle(node):null;
      if(css?.visibility==='hidden'||css?.visibility==='collapse'||css?.display==='none')return false;
    }
    return true;
  }
  function returnMountTarget() {
    // Keep the native modal's focus boundary intact. Retry after it closes.
    if(Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]')).some(returnTargetVisible))return null;
    // The current sidebar wordmark is an SVG, not a labelled home link.
    // Share its existing flex row so native search/notification controls keep
    // their own space; do not position a floating button over those controls.
    const wordmark=Array.from(document.querySelectorAll('#app-shell-sidebar svg > title, .app-shell-left-panel svg > title, [data-testid="sidebar"] svg > title')).find(title=>{
      const box=title.parentElement?.parentElement;
      if(title.textContent.trim()!=='ChatGPT'||!returnTargetVisible(box))return false;
      const r=box.getBoundingClientRect();return r.left<240&&r.top<120&&r.width<200&&r.height<80;
    });
    if(wordmark){
      const svg=wordmark.parentElement,row=svg.closest('[class~="h-toolbar"]');
      if(row){
        let brand=svg;while(brand.parentElement!==row)brand=brand.parentElement;
        const children=Array.from(row.children).filter(node=>node!==returnHost);
        const css=getComputedStyle(row),gap=parseFloat(css.columnGap)||0;
        const used=children.reduce((sum,node)=>sum+node.getBoundingClientRect().width,0)+gap*Math.max(0,children.length-1);
        const available=row.clientWidth-(parseFloat(css.paddingLeft)||0)-(parseFloat(css.paddingRight)||0)-used;
        // Reserve only our own button's space. Never rewrite the native row.
        if(available<46)return {header:row,target:row.parentElement,after:row,below:true};
        return {header:row,target:row,after:brand};
      }
      return {header:svg.parentElement,target:svg.parentElement,after:svg};
    }
    const logos=Array.from(document.querySelectorAll('[data-testid="chatgpt-logo"], [data-testid="logo"], a[href="/"], a[href="https://chatgpt.com/"], [aria-label="ChatGPT"]')).map(node=>node.closest('a,button')||node);
    const logo=logos.find(node=>{
      if(!returnTargetVisible(node))return false;
      const r=node.getBoundingClientRect(),name=[node.getAttribute('aria-label'),node.getAttribute('title'),node.textContent].filter(Boolean).join(' ');
      return r.left<240&&r.top<120&&(node.matches('[data-testid="chatgpt-logo"], [data-testid="logo"]')||node.querySelector('[data-testid="chatgpt-logo"], [data-testid="logo"]')||/ChatGPT|ホーム|\bHome\b/i.test(name));
    });
    if(logo?.parentElement)return {header:logo.parentElement,target:logo.parentElement,after:logo};
    const header=Array.from(document.querySelectorAll('header, [role="banner"]')).find(returnTargetVisible);
    let inset=0;
    if(header){
      const h=header.getBoundingClientRect();
      for(const sidebar of document.querySelectorAll('#app-shell-sidebar, .app-shell-left-panel, [data-testid="sidebar"]')){
        if(!returnTargetVisible(sidebar))continue;
        const r=sidebar.getBoundingClientRect();
        if(r.left<=h.left&&r.right>h.left&&r.right<h.right&&r.top<h.bottom&&r.bottom>h.top)inset=Math.max(inset,r.right-h.left+6);
      }
    }
    return {header,inset,target:header||Array.from(document.querySelectorAll('main')).find(returnTargetVisible)||document.body};
  }
  function mountReturnButton() {
    if(extensionStopped||!viewToggle||!document.body)return;
    if(!returnHost){
      returnHost=document.createElement('span');returnHost.id='cgww-return';
      returnHost.style.cssText='display:inline-flex;flex:0 0 auto;align-self:center;position:static;max-width:100%;vertical-align:middle';
      returnRoot=returnHost.attachShadow({mode:'open'});
      const css=document.createElement('style');css.textContent='button{font:12px system-ui;min-height:32px;padding:4px 6px;white-space:nowrap;border:1px solid #c8d3df;border-radius:6px;background:#fff;color:#243b51;cursor:pointer;pointer-events:auto}button:focus-visible{outline:2px solid #448af0;outline-offset:1px}';returnRoot.appendChild(css);
    }
    if(!returnObserver&&typeof MutationObserver==='function'){
      // A route may retain a hidden header, replace body, or reveal its header
      // after a temporary fallback. Reparent only when the native target changes.
      returnObserver=new MutationObserver(records=>{
        if(state.enabled||records.every(record=>record.target===returnHost))return;
        syncMainSidebar();
        const next=returnMountTarget();
        if(next&&(!returnHost.isConnected||returnHost.parentElement!==next.target||(next.after&&returnHost.previousElementSibling!==next.after)||(!next.after&&returnHost.style.marginLeft!==`${next.inset||0}px`)))mountReturnButton();
      });
      returnObserver.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden','inert','aria-hidden','open','aria-modal']});
    }
    returnHost.hidden=state.enabled;returnHost.style.display=state.enabled?'none':'inline-flex';
    if(state.enabled){if(viewToggle.parentElement!==overlay)overlay.insertBefore(viewToggle,saveBadge);return;}
    const next=returnMountTarget();if(!next)return;
    const {header,target,after}=next;
    returnHost.style.display=next.below?'flex':'inline-flex';returnHost.style.width=next.below?'fit-content':'auto';
    returnHost.style.position=header?'static':'sticky';returnHost.style.top='0px';returnHost.style.zIndex=header?'auto':'1';returnHost.style.pointerEvents='auto';
    returnHost.style.marginLeft=after&&!next.below?'6px':`${next.inset||0}px`;returnHost.style.marginRight=!after||next.below?'auto':'0px';returnHost.style.order=after?'0':'-1';
    // Use native flow, never a fixed overlay or viewport-height offset.
    if(returnHost.parentElement!==target||(after&&returnHost.previousElementSibling!==after)){if(after)target.insertBefore(returnHost,after.nextSibling);else target.insertBefore(returnHost,target.firstChild);}
    if(viewToggle.parentNode!==returnRoot)returnRoot.appendChild(viewToggle);
  }

  function placeOverlay() {
    if(!overlay)return;
    overlay.hidden=!state.enabled;mountReturnButton();
    if(!state.enabled){if(overlayMenu)overlayMenu.hidden=true;return;}
    overlay.classList.add('docked');overlay.style.left='0px';overlay.style.top='0px';overlay.style.width='40px';overlay.style.maxWidth='40px';
    if(overlayMenu){
      const menuWidth=sidebarDisplayWidth();
      overlayMenu.classList.add('docked');overlayMenu.style.left='40px';overlayMenu.style.top='0px';overlayMenu.style.width=menuWidth+'px';overlayMenu.style.maxHeight=window.innerHeight+'px';overlayMenu.style.height=window.innerHeight+'px';
    }
  }

  function syncOverlay() {
    if(!viewToggle)return;
    viewToggle.textContent=state.enabled?'メイン（元画面）':'分割';
    viewToggle.title=state.enabled?'メインチャット（元画面）を表示。分割タブと入力は保持':'現在はメインチャット（元画面）です。分割表示へ切り替え';
    viewToggle.setAttribute('aria-label',state.enabled?'メインチャット（元画面）を表示':(state.panes.length?'メインチャット表示中。分割表示に戻る':'メインチャット表示中。分割表示を開始'));
    if(!menuControls)return;
    menuControls.add.disabled=false;menuControls.sidebarVisible.disabled=!state.enabled;menuControls.url.disabled=!state.enabled;menuControls.width.disabled=!state.enabled||settings.equalizeColumns;menuControls.apply.disabled=menuControls.width.disabled;
    menuControls.width.value=String(settings.nativePaneWidth?(contentWidthDetected?originalMaxWidth:Core.DEFAULTS.paneWidth):Math.min(settings.paneWidth,originalMaxWidth));menuControls.width.max=String(originalMaxWidth);menuControls.equal.checked=settings.equalizeColumns;menuControls.equal.disabled=!state.enabled;
    menuControls.sidebarVisible.textContent=sidebarRegionHidden?'左ペインを表示':'左ペインを隠す';menuControls.sidebarVisible.setAttribute('aria-pressed',String(!sidebarRegionHidden));menuControls.sidebarVisible.setAttribute('aria-label',menuControls.sidebarVisible.textContent);
    menuControls.sidebar.value=String(Math.round(sidebarDisplayWidth()));menuControls.sidebar.disabled=settings.sidebarLocked;menuControls.sidebarApply.disabled=settings.sidebarLocked;menuControls.sidebarReset.disabled=settings.sidebarLocked;
    menuControls.sidebarLock.textContent=settings.sidebarLocked?'ロック解除':'ロック';menuControls.sidebarLock.setAttribute('aria-pressed',String(settings.sidebarLocked));
    menuControls.parkedList.replaceChildren();
    const parked=state.panes;
    menuControls.parkedHeading.textContent=`タブ一覧 (${parked.length})`;
    for(const p of parked){
      const row=create('div','menu-row tab-row'),name=button(p.title,`${p.title} を選択`,()=>{selectConversation(p);paneNodes.get(p.id)?.foldButton?.focus();},'parked-title');name.disabled=!state.enabled;row.classList.toggle('selected',p.id===state.activeId);name.title=p.title;
      name.setAttribute('aria-pressed',String(p.id===state.activeId));
      const status=create('span','tab-state sr-only',`${!p.visible?'退避中':p.folded?'折りたたみ中':'表示中'}${p.id===state.activeId?'・選択中':''}${!state.enabled?'・分割表示休止中':''}`);
      const collapsed=!p.visible||p.folded;
      const restore=button(collapsed?'□':'−',`${p.title} を${collapsed?'復元':'折りたたむ'}`,()=>{if(collapsed){selectConversation(p);paneNodes.get(p.id)?.foldButton?.focus();}else setPaneFolded(p,true);},'tab-toggle');restore.setAttribute('aria-label',`${p.title} を${collapsed?'復元':'折りたたむ'}`);restore.setAttribute('aria-expanded',String(!collapsed));restore.disabled=!state.enabled;
      row.append(name,status,restore);appendDraftRecovery(row,p);menuControls.parkedList.appendChild(row);
    }
    if(!parked.length)menuControls.parkedList.appendChild(create('p','','タブはありません。'));
    if(menuControls.historyEntry)menuControls.historyEntry.textContent=`閉じた履歴 (${closedPanes.length})`;
    renderClosedHistory();
    placeOverlay();
  }

  function appendDraftRecovery(row,p){
    const backups=(p.draftBackups||[]).filter(value=>typeof value==='string'&&value);
    if(!backups.length)return;
    const details=create('details','draft-recovery');details.style.gridColumn='1 / -1';details.style.minWidth='0';
    details.appendChild(create('summary','',`退避テキスト (${backups.length}件)`));
    details.appendChild(create('p','','送信済みの文面が含まれる場合があります。必要な文字だけコピーして手動で貼り付けてください。入力欄への挿入・送信は行いません。'));
    const choice=create('select');choice.setAttribute('aria-label',`${p.title} の退避テキストを選択`);
    backups.forEach((text,index)=>{const option=create('option','',`${index+1} (${text.length}文字)`);option.value=String(index);choice.appendChild(option);});choice.value='0';
    const copyText=create('textarea');copyText.readOnly=true;copyText.rows=4;copyText.style.width='100%';copyText.style.boxSizing='border-box';copyText.setAttribute('aria-label',`${p.title} の退避テキスト（コピー用・読み取り専用）`);copyText.value=backups[0];
    choice.addEventListener('change',()=>{copyText.value=backups[Number(choice.value)]||'';});
    const status=create('p');status.setAttribute('role','status');
    const copy=button('コピー','選択した退避テキストをコピー',async()=>{
      const value=backups[Number(choice.value)];
      if(!state.panes.includes(p)||!value||!(p.draftBackups||[]).includes(value)){status.textContent='列の状態が変わりました。メニューを開き直してください。';return;}
      try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(value);status.textContent='コピーしました。会話の入力欄は変更していません。';}
      catch{copyText.focus();copyText.select?.();status.textContent='コピー用の文字を選択しました。Ctrl+Cでコピーしてください。';}
    });
    details.append(choice,copyText,copy,status);row.appendChild(details);
  }

  function resetPaneWidths() {
    settings.nativePaneWidth=true;settings.paneWidth=Core.DEFAULTS.paneWidth;settings.equalizeColumns=false;
    for(const p of state.panes)p.autoWidth=true;
    refreshContentLayout();applyColumnWidths();savePrefs();safeSave();syncOverlay();
  }

  function toggleSidebar() {
    if(!state.enabled)return;
    sidebarRegionHidden=!sidebarRegionHidden;
    ensureMasterSidebar(true);updateGeometry();syncOverlay();
    setStatus(sidebarRegionHidden?'左ペインの表示領域を隠しました。':'左ペインを表示しました。');
  }

  function setSidebarWidth(value,persist=true,automatic=false) {
    if(settings.sidebarLocked)return;
    lockedNativeWidth=null;
    settings.nativeSidebarWidth=automatic;
    settings.sidebarWidth=Core.boundedNumber(value,settings.sidebarWidth,180,520);
    updateGeometry();pinMasterSidebar();syncOverlay();
    if(persist){savePrefs();safeSave();}
  }

  function makeSidebarResize() {
    sidebarHandle=create('div','sidebar-resize');sidebarHandle.setAttribute('role','separator');sidebarHandle.setAttribute('aria-label','左一覧の幅');sidebarHandle.setAttribute('aria-orientation','vertical');sidebarHandle.tabIndex=0;
    let drag=null;
    sidebarHandle.addEventListener('pointerdown',e=>{if(e.button!==0||settings.sidebarLocked)return;e.preventDefault();drag={x:e.clientX,width:sidebarDisplayWidth()};sidebarHandle.setPointerCapture(e.pointerId);});
    sidebarHandle.addEventListener('pointermove',e=>{if(drag&&!settings.sidebarLocked)setSidebarWidth(drag.width+e.clientX-drag.x,false);});
    const end=()=>{if(!drag)return;drag=null;savePrefs();safeSave();};sidebarHandle.addEventListener('pointerup',end);sidebarHandle.addEventListener('pointercancel',end);
    sidebarHandle.addEventListener('keydown',e=>{if(settings.sidebarLocked||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();setSidebarWidth(sidebarDisplayWidth()+(e.key==='ArrowRight'?10:-10));});
    shadow.appendChild(sidebarHandle);
  }

  function setPaneFolded(p,folded) {
    p.folded=Boolean(folded);
    if(!p.folded&&deferredRestoredPanes.has(p))renderPane(p);
    state.activeId=p.id;applyColumnWidths();markActive();safeSave();syncOverlay();
    const entry=paneNodes.get(p.id);
    (p.folded?entry?.restoreButton:entry?.foldButton)?.focus();
  }

  function foldAllPanes() {
    if(!state.enabled)return;
    const expanded=state.panes.filter(p=>p.visible&&!p.folded);
    if(!expanded.length)return;
    for(const p of expanded)p.folded=true;
    applyColumnWidths();markActive();safeSave();syncOverlay();
  }

  function restoreParkedPane(p) {
    p.visible=true;state.activeId=p.id;renderPane(p);markActive();applyColumnWidths();safeSave();syncOverlay();
  }

  function attachDraftRecovery(frame) {
    if(!Drafts||frame._cgwwClosed)return;
    try{
      const doc=frame.contentDocument;
      if(!doc||frame.contentWindow.location.origin!==Core.ORIGIN)return;
      if(frame._cgwwDraftDocument!==doc){
        frame._cgwwDraftRecovery?.dispose();frame._cgwwDraftDocument=doc;
        frame._cgwwDraftRecovery=Drafts.connect(doc,frame._cgwwPane,()=>{syncNewChatLocation(frame);safeSave();},text=>setStatus(text,true),()=>{const href=frame.contentWindow.location.href;return Core.paneKey(href)||(Core.newChatUrl(href)?'draft:'+Core.newChatUrl(href):undefined);});
      }
      frame._cgwwDraftRecovery.attempt();
    }catch{/* Cross-origin/login composers remain untouched. */}
  }

  function captureDrafts() {
    for(const entry of paneNodes.values())entry.iframe?._cgwwDraftRecovery?.capture();
    return safeSave();
  }

  function renderClosedHistory() {
    if(!menuControls?.historyList)return;
    const query=menuControls.search.value.trim().toLocaleLowerCase();
    menuControls.historyList.replaceChildren();
    for(const p of closedPanes.filter(p=>(p.title+' '+p.url).toLocaleLowerCase().includes(query))){
      const item=button(p.title+' — '+p.url,'保持中なら同じページに戻り、それ以外は再読み込みで復元',()=>restoreClosedPane(p.id));
      item.disabled=!state.enabled;
      item.style.whiteSpace='normal';item.style.overflowWrap='anywhere';menuControls.historyList.appendChild(item);
    }
    if(!menuControls.historyList.children.length)menuControls.historyList.appendChild(create('p','','該当する履歴はありません。'));
  }

  function restoreClosedPane(id) {
    if(!state.enabled)return;
    const index=closedPanes.findIndex(p=>p.id===id);if(index<0)return;
    if(pendingClose()?.historyId===id){if(undoClose())selectConversation(state.panes.find(p=>p.id===state.activeId));return;}
    const existing=findConversation(closedPanes[index].url);
    if(existing){closedPanes.splice(index,1);selectConversation(existing);return;}
    if(state.panes.length>=200){setStatus('200列の上限です。不要な列を閉じてから復元してください。退避だけでは列数は減りません。',true);return;}
    const saved=closedPanes.splice(index,1)[0],p={...saved,id:newId(),visible:true};
    state.panes.push(p);state.activeId=p.id;renderPane(p);markActive();safeSave();syncOverlay();
  }

  const detaching=new Set();
  async function detachPane(p) {
    if(detaching.has(p.id))return;
    if(!Core.chatUrl(p.url)||p.newChat){setStatus('送信済みの会話を選んでください。新規会話と入力は元の列に保持します。',true);return;}
    if(!confirm('会話URLを新規ウィンドウで開き、元の列を折りたたみます。下書き・添付・生成中の状態は元の列に残り、自動移行しません。続けますか？'))return;
    detaching.add(p.id);
    try{
      captureDrafts();if(!await flushWorkspace())return;
      await window.CGWWDetached.request({action:'detach',workspaceId,url:p.url,title:p.title});
      if(state.panes.includes(p))setPaneFolded(p,true);
    }catch(e){setStatus(e.message||'新規ウィンドウを作成できませんでした。元の列を保持しています。',true);}
    finally{detaching.delete(p.id);}
  }

  function releaseClosedPane() {
    if(typeof clearTimeout==='function')clearTimeout(undoTimer);undoTimer=null;
    const undo=lastClosed;lastClosed=null;if(!undo)return;
    const entry=undo.entry,frame=entry?.iframe;
    if(frame){
      frame._cgwwClosed=true;
      frame._cgwwFrameObserver?.disconnect();frame._cgwwFrameCleanup?.();frame._cgwwNavigationCleanup?.();frame._cgwwDraftRecovery?.dispose();
      frame.remove();
      for(const key of Object.keys(frame))if(key.startsWith('_cgww'))delete frame[key];
      frame._cgwwClosed=true;
      entry.iframe=null;
    }
    entry?.root.remove();splitWidths.delete(undo.pane);deferredRestoredPanes.delete(undo.pane);
  }

  function pendingClose() {
    if(lastClosed&&Date.now()>=lastClosed.expires){releaseClosedPane();updateRecoveryUI();}
    return lastClosed;
  }

  function findRetainedConversation(url) {
    const undo=pendingClose(),key=Core.paneKey(url);
    if(!undo||!key||undo.pane.branchSource)return null;
    if(undo.entry?.iframe)syncNewChatLocation(undo.entry.iframe);
    return Core.paneKey(undo.pane.url)===key?undo.pane:null;
  }

  function resumeClosedPane() {
    const undo=pendingClose();if(!undo)return null;
    if(typeof clearTimeout==='function')clearTimeout(undoTimer);undoTimer=null;lastClosed=null;
    const p=undo.pane;p.visible=true;
    state.panes.splice(Math.max(0,undo.index),0,p);state.activeId=p.id;
    if(undo.entry){
      // Moving even the same iframe node destroys its browsing context. Keep its
      // original DOM position and use the existing CSS order for visible panes.
      undo.entry.root.classList.remove('closed-pane');undo.entry.root.classList.add('pane');
      undo.entry.root.inert=false;undo.entry.root.hidden=false;paneNodes.set(p.id,undo.entry);
    }else deferredRestoredPanes.delete(p);
    closedPanes=closedPanes.filter(x=>x.id!==undo.historyId);
    renderPane(p);syncPaneOrder();updateRecoveryUI();return p;
  }

  function closePane(p) {
    const entry=paneNodes.get(p.id),frame=entry?.iframe;
    frame?._cgwwDraftRecovery?.capture();
    releaseClosedPane();
    // Text recovery remains explicit and metadata-only history stays durable.
    // The live document (including attachments) is owned only by this undo slot.
    if(p.draft)p.draftBackups=[...new Set([...(p.draftBackups||[]),p.draft])];
    const undo={pane:p,entry:frame?entry:null,index:state.panes.indexOf(p),expires:Date.now()+30000};
    if(frame){entry.root.hidden=true;entry.root.inert=true;entry.root.classList.remove('pane');entry.root.classList.add('closed-pane');}
    else entry?.root.remove();
    paneNodes.delete(p.id);
    state.panes=state.panes.filter(x=>x.id!==p.id);
    if(p.url&&!p.branchSource)closedPanes.unshift({id:newId(),url:p.url,title:p.title,titleMode:p.titleMode,width:p.width,...(typeof p.autoWidth==='boolean'?{autoWidth:p.autoWidth}:{}),...(p.newChat?{newChat:true}:{})});
    closedPanes=closedPanes.slice(0,200);
    undo.historyId=p.url&&!p.branchSource?closedPanes[0]?.id:null;lastClosed=undo;
    if(typeof setTimeout==='function')undoTimer=setTimeout(()=>{releaseClosedPane();updateRecoveryUI();},30000);
    updateRecoveryUI();
    state.activeId=state.panes.find(x=>x.visible)?.id||null;
    syncPaneOrder();markActive();applyColumnWidths();safeSave();syncOverlay();
    setStatus('列を閉じました。30秒以内は「閉じた列を元に戻す」で入力・添付を含むページに戻れます。次の列を閉じるか、この画面を再読み込みすると保持を終了します。');
  }

  function undoClose() {
    const undo=pendingClose();if(!undo)return false;
    const p=undo.pane,existing=findConversation(p.url);
    if((!existing||undo.entry)&&state.panes.length>=200){setStatus('200列の上限です。列を閉じてから元に戻してください。',true);return false;}
    // A live duplicate may have acquired the same URL while this pane was held.
    // Do not silently discard either document's input or attachments.
    if(existing&&!undo.entry){existing.draftBackups=[...new Set([...(existing.draftBackups||[]),...(p.draftBackups||[]),p.draft].filter(x=>x&&x!==existing.draft))];closedPanes=closedPanes.filter(x=>x.id!==undo.historyId);releaseClosedPane();selectConversation(existing);}
    else{resumeClosedPane();markActive();applyColumnWidths();}
    safeSave();syncOverlay();updateRecoveryUI();return true;
  }

  let memoryPanel=null;
  function openMemoryPanel(){
    if(extensionStopped)return;
    closeOverlay();
    memoryPanel??=window.CGWWMemoryPanel.create(shadow,window.CGWWDebug);
    memoryPanel.open();
  }

  function makeOverlay() {
    overlay=create('div','overlay');overlay.setAttribute('role','group');overlay.setAttribute('aria-label','Split View 操作');
    saveBadge=button('未保存・再試行','最新状態の保存を再試行',retryWorkspaceSave);saveBadge.className='overlay-save';saveBadge.setAttribute('aria-label','未保存・再試行');saveBadge.setAttribute('aria-live','polite');
    undoButton=button('閉じた列を元に戻す','直近1列を30秒間保持。入力・添付を含む同じページに戻る',undoClose);
    restoreBadge=create('div','overlay-note');const restoredText=create('p','','前回の作業を復元しました。');restoredText.setAttribute('role','status');restoreBadge.append(restoredText,button('通知を閉じる','復元の通知だけを閉じる。作業はそのまま保持',()=>{autoRestored=false;updateRecoveryUI();menuControls.close.focus();}));
    const grip=button('⠿','操作ボタンをドラッグで移動。矢印キーでも移動できます。',()=>{},'overlay-grip');grip.setAttribute('aria-label','操作ボタンの位置を移動');overlay.appendChild(grip);
    launcher=button('▥ メニュー','タブ一覧・保存したグループを開く',()=>{const open=overlayMenu.hidden;overlayMenu.hidden=!open;launcher.setAttribute('aria-expanded',String(open));if(open){syncOverlay();void showSavedWorkspaces();menuControls.close.focus();}},'overlay-launcher');launcher.setAttribute('aria-label','タブ管理');launcher.setAttribute('aria-expanded','false');launcher.setAttribute('aria-controls','cgww-overlay-menu');overlay.appendChild(launcher);
    const add=button('＋ 新しいチャット','独立した新しいチャットを右端に追加',event=>{if(event.detail>1)return;if(!state.enabled)setEnabled(true,true);addNewChat();syncOverlay();},'overlay-add');add.setAttribute('aria-label','新しいチャット');overlay.appendChild(add);
    const foldAll=button('全部縮小','全部縮小：表示中のタブを折りたたむ（ページと入力を保持）',foldAllPanes,'overlay-fold-all');foldAll.setAttribute('aria-label','全部縮小');overlay.appendChild(foldAll);
    const sidebarVisible=button('左ペインを隠す','左ペインの表示領域を切り替えます。本体の履歴は開いたまま保持します',toggleSidebar,'overlay-sidebar');overlay.insertBefore(sidebarVisible,add);
    viewToggle=button('分割を開始','分割表示を開始',()=>{setEnabled(!state.enabled);viewToggle.focus();},'overlay-view');overlay.appendChild(viewToggle);undoButton.className='overlay-undo';undoButton.setAttribute('aria-label','閉じた列を元に戻す');overlay.append(saveBadge,undoButton);const optionsButton=button('設定','列幅・余白・タブ数の警告を変更する',openOptions,'overlay-options');optionsButton.setAttribute('aria-label','オプションを開く');overlay.appendChild(optionsButton);updateRecoveryUI();shadow.appendChild(overlay);
    overlayMenu=create('section','overlay-menu');overlayMenu.id='cgww-overlay-menu';overlayMenu.hidden=true;overlayMenu.setAttribute('role','dialog');overlayMenu.setAttribute('aria-label','タブ管理');
    const heading=create('div','menu-heading');heading.appendChild(create('h3','','タブ管理'));const close=button('×','メニューを閉じる',()=>closeOverlay());close.setAttribute('aria-label','メニューを閉じる');heading.appendChild(close);overlayMenu.appendChild(heading);
    if(window.CGWWDebug)overlayMenu.appendChild(button('メモリ診断','各タブのメモリ指標を比較する',openMemoryPanel));
    const help=create('details','operation-help');help.appendChild(create('summary','','左側の操作ボタンの使い方'));for(const text of ['メニュー：タブ一覧・グループの保存と切替を開きます。','左ペインを隠す／表示：本体の履歴を開いたまま、左の表示領域だけを切り替えます。','新しいチャット：右端に空のチャットを追加します。','全部縮小：すべての列を折りたたみます。ページ・入力・添付は保持します。','メイン（元画面）／分割へ：横並び表示と元のChatGPT画面を切り替えます。','閉じた列を元に戻す：直近1列を、閉じてから30秒以内なら入力・添付ごと戻します。','設定：列幅・余白・タブ追加の警告を変更します。','⠿：操作ボタンのまとまりを移動します。'])help.appendChild(create('p','overlay-note',text));overlayMenu.appendChild(help);
    const mainEntry=button('メイン（元画面）を表示','横並び表示から、元のChatGPT画面に戻る',()=>{setEnabled(false);viewToggle.focus();},'menu-main');mainEntry.setAttribute('aria-label','メインチャット（元画面）を表示');overlayMenu.appendChild(mainEntry);
    const displaySettings=create('details','display-settings'),settingsSummary=create('summary','','表示設定');displaySettings.appendChild(settingsSummary);
    const tabsSection=create('section','menu-section tab-section'),groupsSection=create('section','menu-section group-section');tabsSection.setAttribute('aria-label','タブ一覧');groupsSection.setAttribute('aria-label','タブグループ');
    let rowTarget=displaySettings;const row=()=>{const e=create('div','menu-row');rowTarget.appendChild(e);return e;};
    rowTarget=tabsSection;const url=button('URLから追加','会話URLを入力して追加',()=>{addFromPrompt();syncOverlay();});row().appendChild(url);rowTarget=displaySettings;
    const equalLabel=create('label','','列を等分 '),equal=create('input');equal.type='checkbox';equal.setAttribute('aria-label','列を等分');equal.addEventListener('change',()=>{setEqualize(equal.checked);syncOverlay();});equalLabel.appendChild(equal);row().appendChild(equalLabel);
    const widthRow=row(),widthLabel=create('label','','全列幅 (px)'),width=create('input');width.id='cgww-menu-width';width.type='number';width.min='320';width.max=String(originalMaxWidth);widthLabel.htmlFor=width.id;const apply=button('適用','全列の幅を変更',()=>{if(!width.checkValidity())return;settings.nativePaneWidth=false;settings.paneWidth=Core.boundedNumber(width.value,settings.paneWidth,320,originalMaxWidth);for(const p of state.panes){p.width=settings.paneWidth;p.autoWidth=false;}applyColumnWidths();savePrefs();safeSave();syncOverlay();});const widthReset=button('リセット','全列をChatGPT標準幅に戻す',resetPaneWidths);widthReset.setAttribute('aria-label','全列幅をリセット');widthRow.append(widthLabel,width,apply,widthReset);
    const sideRow=row(),sidebar=create('input');sidebar.type='number';sidebar.min='180';sidebar.max='520';sidebar.setAttribute('aria-label','左一覧幅 (px)');
    const sidebarApply=button('適用','左一覧幅を適用',()=>{if(sidebar.checkValidity())setSidebarWidth(sidebar.value);});
    const sidebarReset=button('リセット','左一覧幅をリセット',()=>setSidebarWidth(Core.DEFAULTS.sidebarWidth,true,true));sidebarReset.setAttribute('aria-label','左一覧幅をリセット');
    const sidebarLock=button('ロック','左一覧の幅変更をロック・解除',()=>{
      lockedNativeWidth=followsNativeWidth()?Math.max(180,sidebarDisplayWidth()):null;
      settings.sidebarLocked=!settings.sidebarLocked;pinMasterSidebar();updateGeometry();savePrefs();safeSave();syncOverlay();
    });sidebarLock.setAttribute('aria-label','左一覧幅のロック');
    sideRow.append(create('label','','左一覧幅 (px)'),sidebar,sidebarApply);row().append(sidebarReset,sidebarLock);
    const parkedHeading=create('h3','','タブ一覧 (0)'),parkedList=create('div');tabsSection.replaceChildren(parkedHeading,parkedList,url);overlayMenu.append(tabsSection,restoreBadge,groupsSection);groupsSection.appendChild(create('h3','','タブグループ'));rowTarget=tabsSection;
    const historyEntry=button('閉じた履歴 (0)','このワークスペースで閉じた列を検索',()=>{historyPanel.hidden=!historyPanel.hidden;historyEntry.setAttribute('aria-expanded',String(!historyPanel.hidden));});historyEntry.setAttribute('aria-expanded','false');row().appendChild(historyEntry);
    const historyPanel=create('div'),search=create('input'),historyList=create('div');historyPanel.hidden=true;search.type='search';search.setAttribute('aria-label','閉じた履歴をタイトル・URLで検索');search.placeholder='タイトル・URLで検索';search.addEventListener('input',renderClosedHistory);historyPanel.append(create('p','','このワークスペースで閉じた列のみ。直近1列は30秒間、入力・添付を含むページを保持します。それ以外は再読み込みで開き、未送信入力は戻りません。'),search,historyList);tabsSection.appendChild(historyPanel);rowTarget=groupsSection;
    const groupSaveDetails=create('div','group-save-form');groupSaveDetails.hidden=true;groupSaveDetails.id='cgww-group-save-form';
    const groupStart=button('グループを保存','名前を入力して現在のタブグループを保存',()=>{if(switching)return;const date=new Date();groupName.value=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;groupStatus.textContent='';groupSaveDetails.hidden=false;groupStart.setAttribute('aria-expanded','true');groupName.focus();});groupStart.setAttribute('aria-expanded','false');groupStart.setAttribute('aria-controls',groupSaveDetails.id);groupsSection.appendChild(groupStart);rowTarget=groupSaveDetails;
    const groupName=create('input');groupName.type='text';groupName.maxLength=100;groupName.setAttribute('aria-label','タブグループ名');groupName.placeholder='タブグループ名';
    const groupSave=button('名前を付けて保存','現在のタブグループをコピーして保存',saveNamedGroup);const groupCancel=button('キャンセル','保存せず入力欄を閉じる',()=>{if(switching)return;groupSaveDetails.hidden=true;groupStart.setAttribute('aria-expanded','false');groupStart.focus();});row().append(groupName,groupSave,groupCancel);
    const groupStatus=create('p','overlay-note');groupStatus.setAttribute('role','status');groupSaveDetails.appendChild(groupStatus);rowTarget=groupsSection;
    row().appendChild(button('保存済みタブグループを表示','名前付きグループと以前の作業の一覧を表示',showSavedWorkspaces));const savedList=create('div','saved-groups');groupsSection.appendChild(savedList);groupsSection.appendChild(groupSaveDetails);rowTarget=displaySettings;
    displaySettings.appendChild(create('p','overlay-note','その他の設定では本文余白・既定の表示設定・設定JSONの入出力を変更できます。'));
    row().appendChild(button('その他の設定','拡張のオプション画面を開く',openOptions));
    shadow.appendChild(overlayMenu);menuControls={mainEntry,foldAll,groupStart,groupSaveDetails,groupCancel,displaySettings,tabsSection,groupsSection,groupName,groupSave,groupStatus,savedList,close,add,url,width,apply,equal,sidebarVisible,sidebar,sidebarApply,sidebarReset,sidebarLock,parkedHeading,parkedList,historyEntry,historyPanel,search,historyList};
    let dragging=null;
    grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();closeOverlay(false);const r=overlay.getBoundingClientRect();dragging={x:e.clientX,y:e.clientY,left:r.left,top:r.top};grip.setPointerCapture(e.pointerId);});
    grip.addEventListener('pointermove',e=>{if(!dragging)return;overlayPosition={x:dragging.left+e.clientX-dragging.x,y:dragging.top+e.clientY-dragging.y};placeOverlay();});
    const end=()=>{if(!dragging)return;dragging=null;const r=overlay.getBoundingClientRect();overlayPosition={x:r.left,y:r.top};safeSave();};grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);
    grip.addEventListener('keydown',e=>{const steps={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]},d=steps[e.key];if(!d)return;e.preventDefault();const r=overlay.getBoundingClientRect();overlayPosition={x:r.left+d[0],y:r.top+d[1]};placeOverlay();safeSave();});
    document.addEventListener('pointerdown',e=>{const path=e.composedPath();if(!path.includes(overlay)&&!path.includes(overlayMenu))closeOverlay(false);},true);
    shadow.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlayMenu.hidden){e.preventDefault();closeOverlay();}});
    window.addEventListener('resize',()=>{updateGeometry();placeOverlay();});syncOverlay();
  }

  function openOptions() {
    if(!chrome.runtime?.sendMessage){setStatus('オプションは拡張環境で開いてください。',true);return;}
    chrome.runtime.sendMessage({type:'CGWW_OPEN_OPTIONS'},result=>{if(chrome.runtime.lastError||!result?.ok)setStatus('オプションを開けませんでした。',true);});
  }

  function applyPreferences(raw) {
    const previous=settings;settings=Core.normalizeSettings(raw);
    if(!settings.nativeSidebarWidth||!settings.sidebarLocked)lockedNativeWidth=null;
    if(previous.paneWidth!==settings.paneWidth||previous.nativePaneWidth!==settings.nativePaneWidth)for(const p of state.panes){p.width=settings.paneWidth;p.autoWidth=settings.nativePaneWidth;}
    if(previous.hideFrameSidebar!==settings.hideFrameSidebar)paneNodes.forEach(entry=>{if(entry.iframe)applyIframeSidebarRule(entry.iframe);});
    scheduleContentLayout();updateGeometry();ensureMasterSidebar();syncOverlay();safeSave();
  }

  function syncPaneOrder() {
    state.panes.forEach((pane,index)=>{const entry=paneNodes.get(pane.id);if(!entry)return;entry.root.style.order=String(index);entry.root.dataset.visualOrder=String(index);entry.root.setAttribute('aria-label',`分割タブ ${index+1}`);entry.index.textContent=String(index+1);entry.grip.setAttribute('aria-label',`列 ${index+1} を移動`);entry.foldedGrip?.setAttribute('aria-label',`列 ${index+1} を移動`);});
  }

  function reorderPane(sourceId,targetId,after=false) {
    const next=Core.movePane(state.panes,sourceId,targetId,after);
    if(next===state.panes)return;
    state.panes=next;syncPaneOrder();safeSave();setStatus('列の順番を変更しました。会話の再読み込みはしていません。');
  }

  function attachPaneDrag(root,grips,pane) {
    const clear=()=>{draggedPaneId=null;paneNodes.forEach(e=>e.root.classList.remove('dragging','drop-before','drop-after'));};
    for(const grip of grips){
      grip.draggable=true;grip.title='ドラッグで列を並べ替え。Alt+←/→でも移動';
      grip.addEventListener('dragstart',event=>{if(!event.dataTransfer)return;draggedPaneId=pane.id;event.dataTransfer.setData(Core.PANE_DRAG_TYPE,pane.id);event.dataTransfer.effectAllowed='move';root.classList.add('dragging');});
      grip.addEventListener('dragend',clear);
      grip.addEventListener('keydown',event=>{if(!event.altKey||!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();const visible=state.panes.filter(p=>p.visible);const i=visible.findIndex(p=>p.id===pane.id),right=event.key==='ArrowRight',target=visible[i+(right?1:-1)];if(target)reorderPane(pane.id,target.id,right);});
    }
    root.addEventListener('dragover',event=>{if(!draggedPaneId||!Core.isPaneReorderDrag(event.dataTransfer?.types))return;event.preventDefault();event.dataTransfer.dropEffect='move';const after=event.clientX>root.getBoundingClientRect().left+root.getBoundingClientRect().width/2;root.classList.toggle('drop-before',!after);root.classList.toggle('drop-after',after);});
    root.addEventListener('dragleave',()=>root.classList.remove('drop-before','drop-after'));
    root.addEventListener('drop',event=>{if(!draggedPaneId||!Core.isPaneReorderDrag(event.dataTransfer?.types))return;const id=event.dataTransfer.getData(Core.PANE_DRAG_TYPE);if(id!==draggedPaneId)return;event.preventDefault();event.stopPropagation();const rect=root.getBoundingClientRect();reorderPane(id,pane.id,event.clientX>rect.left+rect.width/2);clear();});
  }

  function setPaneStatus(node,text,stateName='') { node.textContent='●';node.title=text;node.setAttribute('aria-label',text);node.dataset.state=stateName; }

  function updateGeometry() {
    if (panel){panel.style.left = `${40+sidebarWidth()}px`;panel.style.top='0px';}
    if(sidebarHandle){sidebarHandle.hidden=!state.enabled||sidebarRegionHidden;sidebarHandle.style.left=`${40+sidebarWidth()-3}px`;sidebarHandle.setAttribute('aria-disabled',String(settings.sidebarLocked));sidebarHandle.setAttribute('aria-valuenow',String(sidebarDisplayWidth()));sidebarHandle.setAttribute('aria-valuemin',String(Math.min(180,sidebarLimit())));sidebarHandle.setAttribute('aria-valuemax',String(sidebarLimit()));}
    applyColumnWidths();
  }

  function setEnabled(enabled, restoring=false) {
    if(extensionStopped)return;
    hideControlTooltip();
    if(enabled)clearMainSidebar();
    if(enabled&&(!state.enabled||!masterObserver)){sidebarInitiallyClosed=!!findNativeOpener()&&!measureNativeSidebar();sidebarOpenedForSplit=null;}
    state.enabled = Boolean(enabled);
    panel.hidden = !state.enabled;
    updateGeometry();
    closeOverlay(false);
    if (state.enabled && state.panes.length === 0 && !restoring) {
      const url = Core.paneUrl(location.href);
      if (url) addPane(url, '現在のチャット');
      else addNewChat();
    }
    if (state.enabled) {
      for (const p of state.panes) if (p.visible) renderPane(p);
      startMasterWatch();ensureMasterSidebar();startNativeMenuWatch();
    } else {stopNativeMenuWatch();stopMasterWatch();restoreSidebarBeforeSplit();syncMainSidebar();}
    applyColumnWidths(); syncOverlay(); safeSave();
  }

  function confirmPaneAddition() {
    const count=state.panes.filter(p=>p.visible).length+1;
    return !settings.paneWarningEnabled||count<settings.paneWarningThreshold||confirm(`表示するタブが${count}個になります。追加しますか？ 警告のON/OFFとタブ数は設定で変更できます。`);
  }

  function addNewChat(rawUrl=Core.ORIGIN+'/') {
    const url=Core.newChatUrl(rawUrl);if(!url)return false;
    if(state.panes.length>=200){setStatus('動作保護のため200列が上限です。',true);return false;}
    if(!confirmPaneAddition())return false;
    const p={id:newId(),url,newChat:true,title:'新しいチャット',titleMode:'native',width:settings.paneWidth,autoWidth:settings.nativePaneWidth,visible:true};
    // Never deduplicate draft URLs: each blank chat owns an independent document.
    state.panes.push(p);state.activeId=p.id;renderPane(p);markActive();applyColumnWidths();safeSave();
    scroller.scrollLeft=scroller.scrollWidth;setStatus('新しいチャットを右端に追加しました。');return true;
  }

  function syncNewChatLocation(frame) {
    const p=frame._cgwwPane;
    if(p?.branchSource){checkBranchLocation(p);return;}
    if(!p)return;
    try{
      const href=frame.contentWindow.location.href,fresh=Core.newChatUrl(href),url=Core.paneUrl(href)||fresh;if(!url||url===p.url)return;
      const previous=Core.paneKey(p.url)||Core.newChatUrl(p.url),next=Core.paneKey(url)||fresh;
      if(previous&&previous!==next){
        if(frame._cgwwDraftRecovery?.navigation)frame._cgwwDraftRecovery.navigation();
        else{
          if(p.draft)p.draftBackups=[...new Set([...(p.draftBackups||[]),p.draft])];
          delete p.draft;
        }
        if(Core.conversationKey(p.url)&&!Core.isProvisionalChat(p.url)){p.title='ChatGPT チャット';p.titleMode='native';}
      }
      p.url=url;if(fresh)p.newChat=true;else delete p.newChat;safeSave();
    }catch{/* Same-origin only. */}
  }

  function newChatControl(event) {
    const target=event.target,ElementClass=target?.ownerDocument?.defaultView?.Element||Element;
    if(!(target instanceof ElementClass))return null;
    const control=target.closest('a[href],button,[role="button"]');
    if(!control||control.disabled||control.getAttribute?.('aria-disabled')==='true'||control.hasAttribute?.('download'))return null;
    const label=(control.getAttribute?.('aria-label')||control.getAttribute?.('title')||control.textContent||'').trim();
    const known=control.getAttribute?.('data-octane-navigation-item')==='new_chat'||['create-new-chat-button','new-chat-button'].includes(control.getAttribute?.('data-testid'));
    // An explicit project page link opens that native page in its own pane.
    if(control.tagName==='A'&&Core.newChatUrl(control.href)?.endsWith('/project'))return control;
    if(!known&&!/^(?:New chat|新しいチャット|新規チャット|.+ で新しいチャット|New chat in .+)$/i.test(label))return null;
    if(!newChatDestination(control))return null;
    return control;
  }

  function newChatDestination(control) {
    if(control.tagName==='A')return Core.newChatUrl(control.href);
    // The home command stays global even inside a project conversation.
    if(control.getAttribute?.('data-initial-home-action')==='new-chat')return Core.ORIGIN+'/';
    const label=(control.getAttribute?.('aria-label')||control.getAttribute?.('title')||control.textContent||'').trim();
    if(/^(?:.+ で新しいチャット|New chat in .+)$/i.test(label)){
      const row=control.closest('[data-app-action-sidebar-project-row]');
      const id=row?.getAttribute?.('data-app-action-sidebar-project-id');
      return /^g-p-[0-9a-f]{32}$/i.test(id||'')?Core.newChatUrl(Core.ORIGIN+'/g/'+id+'/project'):null;
    }
    const current=control.ownerDocument?.defaultView?.location||location;
    // Location alone cannot distinguish project commands from the global sidebar.
    if(/^\/(?:g|project)\//.test(current.pathname||'')||current.search||current.hash)return null;
    return Core.ORIGIN+'/';
  }

  function handleNewChatClick(event) {
    if(isNativeActionMenuEvent(event))return false;
    if(!state.enabled||!settings.interceptSidebar||event.button!==0||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return false;
    const control=newChatControl(event);if(!control)return false;
    event.preventDefault();event.stopImmediatePropagation();if(event.detail>1)return true;
    const url=newChatDestination(control),label=(control.getAttribute?.('aria-label')||control.textContent||'').trim();
    if(control.tagName==='A'&&url?.endsWith('/project')&&!/^(?:New chat|新しいチャット|新規チャット|.+ で新しいチャット|New chat in .+)$/i.test(label))openProjectHome(url);
    else addNewChat(url);return true;
  }

  function openProjectHome(url){
    const existing=state.panes.find(p=>Core.newChatUrl(p.url)===url&&!p.branchSource);
    if(existing){selectConversation(existing);return true;}
    return addNewChat(url);
  }

  function emptyPane() {
    return { id: newId(), url: null, title: '未設定の列', width: settings.paneWidth, autoWidth:settings.nativePaneWidth, visible: true };
  }

  function addEmptyPane() {
    if (state.panes.length >= 200) { setStatus('動作保護のため200列が上限です。', true); return; }
    if (!confirmPaneAddition()) return;
    const p = emptyPane();
    state.panes.push(p);
    state.activeId = p.id;
    renderPane(p);
    markActive(); safeSave();
    applyColumnWidths();
    scroller.scrollLeft = scroller.scrollWidth;
    setStatus('空の列を追加しました。左の履歴から会話を選んでください。');
  }

  function findConversation(url) {
    const key=Core.paneKey(url);if(!key)return null;
    // A draft may already have acquired its conversation URL before its observer ran.
    for(const p of state.panes){
      if(p.branchSource)continue;
      const frame=paneNodes.get(p.id)?.iframe;
      if(frame)syncNewChatLocation(frame);
      if(Core.paneKey(p.url)===key)return p;
    }
    return null;
  }

  function selectConversation(p) {
    p.visible=true;p.folded=false;state.activeId=p.id;
    renderPane(p);markActive();applyColumnWidths();safeSave();syncOverlay();
    paneNodes.get(p.id)?.root.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }

  function addPane(rawUrl, title, forceNew = false) {
    const url = Core.paneUrl(rawUrl);
    if (!url) { setStatus('ChatGPTの会話URL（/c/...）を指定してください。', true); return false; }
    const exists = findConversation(url);
    if (exists) { selectConversation(exists); return true; }
    if(findRetainedConversation(url)){if(!undoClose())return false;selectConversation(state.panes.find(p=>p.id===state.activeId));return true;}
    const active = state.panes.find(p => p.id === state.activeId);
    if (active && !active.url && !forceNew) {
      active.url = url;
      active.title = Core.normalizeTitle(title);active.titleMode='native';
      active.visible = true;
      renderPane(active); markActive(); applyColumnWidths(); safeSave();
      return true;
    }
    if (state.panes.length >= 200) { setStatus('動作保護のため200列が上限です。', true); return false; }
    if (!confirmPaneAddition()) return false;
    const p = { id: newId(), url, title: Core.normalizeTitle(title), titleMode:'native', width: settings.paneWidth, autoWidth:settings.nativePaneWidth, visible: true };
    state.panes.push(p);
    state.activeId = p.id;
    renderPane(p); markActive(); safeSave();
    applyColumnWidths();
    scroller.scrollLeft = scroller.scrollWidth;return true;
  }

  function assignToActive(url, title, forceNew = false) {
    const existing=findConversation(url);if(existing){selectConversation(existing);return true;}
    if(findRetainedConversation(url))return addPane(url,title,forceNew);
    // Incoming conversations never replace a selected/left-hand document.
    const last=state.panes[state.panes.length-1];
    if(last&&last.visible&&!last.url&&!forceNew){last.url=Core.paneUrl(url);if(!last.url)return false;last.title=Core.normalizeTitle(title);state.activeId=last.id;renderPane(last);markActive();safeSave();return true;}
    return addPane(url,title,true);
  }

  function addFromPrompt() {
    const raw = prompt('ChatGPTの会話URL（https://chatgpt.com/c/...）を貼り付けてください。');
    if (raw === null) return;
    const url = Core.paneUrl(raw);
    if (!url) { alert('対応するURLではありません。chatgpt.com の会話URLを入力してください。'); return; }
    addPane(url, '追加したチャット', true);
  }

  function restoreHiddenPane() {
    const hidden = state.panes.filter(p => !p.visible);
    if (!hidden.length) { setStatus('隠した列はありません。'); return; }
    const listing = hidden.map((p, i) => `${i + 1}. ${p.title}`).join('\n');
    const answer = prompt(`戻す列の番号を入力してください。\n${listing}`, '1');
    if (answer === null) return;
    const index = Number(answer) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= hidden.length) return;
    const p = hidden[index]; p.visible = true;
    state.activeId = p.id; renderPane(p); markActive(); applyColumnWidths(); safeSave();
  }

  function historyAnchor(event) {
    const target = event.target;
    // Same-origin iframe elements belong to their own JavaScript realm.
    // Testing them against the parent's Element rejects every iframe click.
    const ElementClass = target?.ownerDocument?.defaultView?.Element || Element;
    if (!(target instanceof ElementClass)) return null;
    return target.closest('a[href]');
  }

  function isSidebarLink(anchor, x, isInsideFrame = false) {
    // Popup menus in the compact navigation rail may extend beyond the
    // user-selected overlay boundary. DOM context takes precedence over X.
    if (anchor.closest(SIDE_NAV + ', nav, aside, [role=menu]')) return true;
    // Coordinates (especially keyboard-generated clientX=0) are not evidence
    // of navigation. Unknown native/content links must keep their own handlers.
    return false;
  }

  function handleHistoryClick(event) {
    if(isNativeActionMenuEvent(event))return;
    if(handleNewChatClick(event))return;
    if (!state.enabled || !settings.interceptSidebar || event.button !== 0 || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const anchor = historyAnchor(event);
    if (!anchor || anchor.hasAttribute?.('download')) return;
    const url = Core.paneUrl(anchor.href);
    if (!url || (!Core.gptUrl(url) && !isSidebarLink(anchor, event.clientX))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    assignToActive(url, Core.normalizeTitle(anchor.innerText || anchor.getAttribute('aria-label') || anchor.textContent), event.shiftKey);
  }

  function attachEmbeddedNavigation(frame, pane) {
    try {
      const doc = frame.contentDocument;
      if (!doc || frame.contentWindow.location.origin !== Core.ORIGIN) return;
      // A click within an iframe does not bubble to the top page. Capture only
      // chat links, preserving default browser behavior for other hyperlinks.
      // Remove any old listener on the same document before attaching.
      if (frame._cgwwDocument === doc) return;
      frame._cgwwDocument = doc;
      frame._cgwwNavigationCleanup?.();
      const onClick = event => {
        if(handleBranchClick(event,pane))return;
        if(isNativeActionMenuEvent(event))return;
        closeOverlay(false);
        if(handleNewChatClick(event))return;
        if (!state.enabled || !settings.interceptSidebar || event.button !== 0 || event.defaultPrevented) return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const anchor = historyAnchor(event);
        if (!anchor || anchor.hasAttribute?.('download')) return;
        const url = Core.paneUrl(anchor.href);
        if (!url) return;
        // Embedded history links and explicit _blank chat links should be
        // opened in workspace columns, not browser windows. Non-chat links
        // retain their original navigation behavior.
        if (!Core.gptUrl(url) && !isSidebarLink(anchor, event.clientX, true) && anchor.target !== '_blank') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        state.activeId = pane.id;
        assignToActive(url, Core.normalizeTitle(anchor.innerText || anchor.getAttribute('aria-label') || anchor.textContent), event.shiftKey);
      };
      const onKey=event=>{if(event.key==='Escape')branchActions.delete(pane);};
      doc.addEventListener('click',onClick,true);doc.addEventListener('keydown',onKey,true);
      frame._cgwwNavigationCleanup=()=>{doc.removeEventListener('click',onClick,true);doc.removeEventListener('keydown',onKey,true);};
    } catch { /* Cross-origin/login pages remain unmodified */ }
  }

  function applyIframeSidebarRule(frame) {
    try {
      const doc = frame.contentDocument;
      if (!doc || frame.contentWindow.location.origin !== Core.ORIGIN || !doc.documentElement) return;
      let style = doc.getElementById('cgww-frame-nav-hide');
      if (!style) {
        style = doc.createElement('style');
        style.id = 'cgww-frame-nav-hide';
        // Direct documentElement child remains effective if the site re-renders <head>.
        doc.documentElement.appendChild(style);
      }
      style.textContent = settings.hideFrameSidebar ? FRAME_NAV_CSS : '';
      if (settings.hideFrameSidebar) tagEmbeddedNavigation(frame);
      // Install once per iframe document; re-apply if SPA navigation replaces the
      // stylesheet. Never overwrite the ChatGPT app's state or storage.
      if (frame._cgwwObservedDocument !== doc) {
        frame._cgwwFrameObserver?.disconnect();
        frame._cgwwFrameCleanup?.();
        frame._cgwwObservedDocument = doc;
        const observer = new MutationObserver((mutations=[]) => {
          syncNewChatLocation(frame);attachDraftRecovery(frame);scheduleContentLayout();
          // Sample initial native labels before a fast user rename. A periodic
          // first observation after the rename cannot distinguish it from a
          // stale newly loaded document and would retain the old master title.
          if(initialized&&mutations.some(m=>{
            const node=m.target?.nodeType===1?m.target:m.target?.parentElement;
            return node?.closest?.(SIDE_NAV)||Array.from(m.addedNodes||[]).some(n=>n.nodeType===1&&(n.matches?.(SIDE_NAV)||n.querySelector?.(SIDE_NAV)));
          }))syncNativeTitles();
          const existing = doc.getElementById('cgww-frame-nav-hide');
          if (!existing) applyIframeSidebarRule(frame);
          else if (settings.hideFrameSidebar) tagEmbeddedNavigation(frame);
        });
        // Hydrated/replaced navigation is usually below <body>, not a direct
        // <html> child. This remains active even when parent pinning is off.
        observer.observe(doc.documentElement, { childList: true, subtree: true, characterData: true,
          attributes: true, attributeFilter: ['class', 'style', 'hidden', 'data-app-shell-trailing-sidebar-visible', 'data-app-shell-tab-panel-controller', 'aria-hidden'] });
        frame._cgwwFrameObserver = observer;
        if(initialized)syncNativeTitles();
        // A new stylesheet may finish loading after the DOM mutation callback.
        // Recheck once layout is ready, independently of parent-sidebar pinning.
        const afterLayout = () => {
          scheduleContentLayout();
          // Request new browser-provided geometry after a stylesheet or resize.
          // The observer also supplies initial entries outside the viewport.
          if(settings.hideFrameSidebar)tagEmbeddedNavigation(frame);
          frame.contentWindow.requestAnimationFrame(()=>{if(!frame._cgwwClosed&&settings.hideFrameSidebar)tagEmbeddedNavigation(frame);});
        };
        const onStylesheetLoad = event => {
          if (event.target?.tagName === 'LINK' && /\bstylesheet\b/i.test(event.target.rel || '')) afterLayout();
        };
        doc.addEventListener('load', onStylesheetLoad, true);
        frame.contentWindow.addEventListener('resize', afterLayout);
        frame._cgwwFrameCleanup = () => {
          if(frame._cgwwNavGeometry?.doc===doc){frame._cgwwNavGeometry.observer.disconnect();frame._cgwwNavGeometry=null;}
          doc.removeEventListener('load', onStylesheetLoad, true);
          frame.contentWindow.removeEventListener('resize', afterLayout);
        };
      }
    } catch { /* security boundary: keep parent page unchanged */ }
  }

  function buildFrame(p, main, foot) {
    const frame = create('iframe');frame._cgwwPane=p;
    window.CGWWMemoryDebug?.registerFrame(frame);
    frame.setAttribute('data-cgww-frame', 'true');
    frame.src = p.url;
    frame.title = `ChatGPT: ${p.title}`;
    // Respect all server-provided iframe and authentication restrictions.
    frame.addEventListener('load', () => {
      if(frame._cgwwClosed)return;
      try {
        const doc = frame.contentDocument;
        if (doc && frame.contentWindow.location.origin === Core.ORIGIN && doc.body?.children.length) {
          syncNewChatLocation(frame);applyIframeSidebarRule(frame);attachDraftRecovery(frame);scheduleContentLayout();
          attachEmbeddedNavigation(frame, p);
          setTimeout(ensureMasterSidebar, 250);
          const displayedUrl = frame.contentWindow.location.href;
          const valid=Core.paneUrl(displayedUrl)||(p.newChat&&Core.newChatUrl(displayedUrl));
          setPaneStatus(foot,valid?'読込済：会話内の履歴リンクもワークスペースへ割当':'読込先が会話以外です。通常のChatGPT画面で認証や対応形式を確認',valid?'loaded':'warning');
        } else {
          setPaneStatus(foot,'埋め込み不可の可能性あり。通常のChatGPT画面で確認','warning');
        }
      } catch {
        setPaneStatus(foot,'認証画面または埋め込み制限。通常のChatGPT画面で確認','warning');
      }
    });
    main.replaceChildren(frame);
    setPaneStatus(foot,'読み込み中… 埋め込み不可の場合は通常のChatGPT画面で確認');
    return frame;
  }

  const branchActions=new WeakMap();
  const automaticBranches=new WeakMap(),activeBranchRequests=new WeakMap();
  function updateBranchNotice(p){
    const notice=paneNodes.get(p.id)?.branchNotice;if(!notice)return;
    notice.hidden=!p.branchSource;
    if(!p.branchSource)return;
    const operation=automaticBranches.get(p);
    if(operation){
      notice.hidden=operation.phase==='opening'||operation.phase==='submitted';
      notice.textContent=operation.phase==='failed'?'分岐メニューを開けませんでした。':'分岐の結果を確認できません。本体の履歴で作成状況を確認してください。';
      return;
    }
    let same=null;
    try{const key=Core.conversationKey(paneNodes.get(p.id)?.iframe?.contentWindow.location.href);if(key)same=key===Core.conversationKey(p.branchOrigin);}catch{}
    notice.textContent=same===true?
      '分岐未作成：元の会話と同じURLです。この列のメッセージの「…」→「会話を分岐する」→「新しいチャットに分岐」を選んでください。':
      '分岐先URLを確認中です。新しい会話と元の会話の関係を確認できるまで、分岐完了として保存しません。';
  }
  function liveBranchSourceUrl(source){
    const frame=paneNodes.get(source?.id)?.iframe;
    if(!frame)return null;
    try{return Core.chatUrl(frame.contentWindow.location.href);}catch{return null;}
  }
  function branchSourceMatches(source,p){
    return !!source&&Core.conversationKey(liveBranchSourceUrl(source))===Core.conversationKey(p.branchOrigin);
  }
  function prepareBranch(source,{automatic=false,fresh=false}={}){
    if(!state.enabled||source.branchSource||!state.panes.includes(source))return;
    const origin=liveBranchSourceUrl(source);
    if(!Core.conversationKey(origin)||Core.isProvisionalChat(origin)){setStatus('分岐準備には保存済み会話が必要です。仮URLは別の列で開き直せる保証がないため、保存後にお試しください。',true);return;}
    const existing=state.panes.find(p=>p.branchSource===source.id);
    if(existing&&!fresh){selectConversation(existing);return existing;}
    if(state.panes.length>=200){setStatus('200列の上限です。',true);return;}
    if(!confirmPaneAddition())return;
    const p={id:newId(),url:origin,branchSource:source.id,branchOrigin:origin,title:'分岐準備: '+source.title,titleMode:'local',width:source.width,autoWidth:source.autoWidth,visible:true};
    if(automatic)automaticBranches.set(p,{source,phase:'opening'});
    state.panes.splice(state.panes.indexOf(source)+1,0,p);
    renderPane(p);syncPaneOrder();selectConversation(p);safeSave();
    if(!automatic)setStatus('まだ分岐は作成していません。隣の準備列で、分岐したいメッセージの「…」から本体の分岐を選んでください。元列の未送信入力・添付はコピーしません。');
    return p;
  }
  function latestBranchTarget(doc,origin){
    const key=Core.conversationKey(origin);
    if(!doc||!key||Core.conversationKey(doc.location?.href)!==key)return null;
    const roots=Array.from(doc.querySelectorAll('[data-chatgpt-conversation-selection-target][data-thread-find-target="conversation"]'))
      .filter(root=>Core.conversationKey(Core.ORIGIN+'/c/'+encodeURIComponent(root.getAttribute('data-chatgpt-conversation-selection-target')||''))===key);
    if(roots.length!==1)return null;
    const keyed=Array.from(roots[0].querySelectorAll('[data-turn-key]'));
    const turns=keyed.length?keyed:Array.from(roots[0].querySelectorAll('article'));
    const answers=turns.filter(turn=>turn.getAttribute('data-message-author-role')==='assistant'||turn.querySelector('[data-message-author-role="assistant"]'));
    const message=answers.at(-1);if(!message)return null;
    // Never silently choose an earlier answer while the latest is streaming.
    const states=[...(message.hasAttribute('data-talvt-turn-state')?[message]:[]),...message.querySelectorAll('[data-talvt-turn-state]')];
    if(keyed.length&&(!states.length||states.some(node=>node.getAttribute('data-talvt-turn-state')!=='complete')))return null;
    if(message.matches('[aria-busy="true"],[data-is-streaming="true"]')||message.querySelector('[aria-busy="true"],[data-is-streaming="true"],.result-streaming'))return null;
    const menus=Array.from(message.querySelectorAll('button[aria-haspopup="menu"]')).filter(button=>!button.disabled&&button.getAttribute('aria-disabled')!=='true'&&button.getClientRects().length);
    const named=menus.filter(button=>/^(?:その他のアクション|メッセージの操作|メッセージのアクション|More actions|More options|Message actions|More)$/i.test((button.getAttribute('aria-label')||button.getAttribute('title')||'').trim()));
    const buttons=named.length?named:menus;
    if(buttons.length!==1)return null;
    const identity={text:branchMessageText(message),turnKey:message.getAttribute('data-turn-key')};
    return identity.text&&findBranchMessage(doc,identity)===message?{identity,trigger:buttons[0]}:null;
  }
  function startBranch(source){
    if(!state.enabled||!state.panes.includes(source)||source.branchSource)return;
    const active=activeBranchRequests.get(source);
    if(active&&state.panes.includes(active)&&active.branchSource){checkBranchLocation(active);selectConversation(active);return;}
    if(active&&['submitted','uncertain'].includes(automaticBranches.get(active)?.phase)){setStatus('分岐処理の結果を確認中です。閉じた列は「元に戻す」で表示できます。');return;}
    if(active)finishAutomaticBranch(source,active);
    activeBranchRequests.delete(source);
    if(nativeBranchForwards.has(source))return;
    const origin=liveBranchSourceUrl(source),doc=paneNodes.get(source.id)?.iframe?.contentDocument;
    const target=latestBranchTarget(doc,origin);
    if(!target){setStatus('分岐できる完了済みの回答が見つかりません。',true);return;}
    // Existing saved preparations may contain input/files; only drive a fresh one.
    const pending=prepareBranch(source,{automatic:true,fresh:true});if(!pending)return;
    activeBranchRequests.set(source,pending);nativeBranchForwards.add(source);
    void forwardNativeBranch(source,pending,target.identity,target.trigger.getAttribute('aria-label'),null,doc);
  }
  function finishAutomaticBranch(source,pending){
    if(activeBranchRequests.get(source)===pending){activeBranchRequests.delete(source);nativeBranchForwards.delete(source);}
    automaticBranches.delete(pending);
  }
  const nativeBranchForwards=new WeakSet();
  function branchMenuTrigger(doc,menu){
    for(let depth=0;menu&&depth<3;depth++){
      const ids=(menu.getAttribute('aria-labelledby')||'').trim().split(/\s+/);
      const trigger=ids.length===1?doc.getElementById(ids[0]):null;
      if(!trigger)return null;
      if(trigger.closest('[data-turn-key], article'))return trigger;
      menu=trigger.closest('[role="menu"]');
    }
    return null;
  }
  function handleBranchClick(event,p){
    if(event.button!==0||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return false;
    const control=event.target?.closest?.('[role="menuitem"],button,a');
    const label=(control?.textContent||'').trim();
    const branch=control?.getAttribute?.('aria-haspopup')!=='menu'&&isNativeActionMenuEvent(event)&&Core.isBranchLabel(label);
    if(p.branchSource){
      branchActions.delete(p);
      if(branch){
        const frame=paneNodes.get(p.id)?.iframe;
        try{if(Core.conversationKey(frame.contentWindow.location.href)===Core.conversationKey(p.branchOrigin))branchActions.set(p,{expires:Date.now()+30000});}catch{/* Authentication boundary. */}
      }
      return false; // The native action is executed only in the preparation document.
    }
    if(!branch)return false;
    const active=activeBranchRequests.get(p);
    if(active&&!state.panes.includes(active)&&!['submitted','uncertain'].includes(automaticBranches.get(active)?.phase))finishAutomaticBranch(p,active);
    if(nativeBranchForwards.has(p)){event.preventDefault();event.stopImmediatePropagation();return true;}
    // A recognized branch must never navigate the original document.
    event.preventDefault();event.stopImmediatePropagation();
    const existing=state.panes.find(x=>x.branchSource===p.id);
    if(existing){selectConversation(existing);setStatus('隣の分岐準備タブを表示しました。入力・添付を守るため自動操作は行いません。このタブで対象メッセージの「…」から分岐してください。');return true;}
    const doc=control.ownerDocument,menu=control.closest?.('[role="menu"]');
    const trigger=menu?branchMenuTrigger(doc,menu):null;
    const message=trigger?.closest?.('[data-turn-key], article');
    const identity=message?{text:branchMessageText(message),turnKey:message.getAttribute('data-turn-key')}:null;
    const identified=identity?.text&&findBranchMessage(doc,identity)===message;
    const pending=prepareBranch(p,{automatic:!!identified});if(!pending)return true;
    if(!identified){setStatus('分岐するメッセージを特定できませんでした。隣の分岐準備タブで対象メッセージの「…」から分岐してください。元のタブはそのままです。',true);return true;}
    activeBranchRequests.set(p,pending);nativeBranchForwards.add(p);
    menu.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
    void forwardNativeBranch(p,pending,identity,trigger.getAttribute('aria-label'),label,doc);
    return true;
  }
  function branchMessageText(message){
    const copy=message.cloneNode(true);for(const node of copy.querySelectorAll('button,[role="button"],svg,[role="menu"],[data-markdown-copy="exclude"]'))node.remove();
    return (copy.textContent||'').replace(/\s+/g,' ').trim();
  }
  function findBranchMessage(doc,identity){
    // Current ChatGPT uses keyed divs rather than articles. Match the key only
    // inside the current conversation, and verify the content as a second guard.
    let candidates;
    if(identity.turnKey!==null){
      if(!identity.turnKey)return null;
      const key=Core.conversationKey(doc.location.href);
      const roots=Array.from(doc.querySelectorAll('[data-chatgpt-conversation-selection-target][data-thread-find-target="conversation"]'))
        .filter(root=>Core.conversationKey(Core.ORIGIN+'/c/'+encodeURIComponent(root.getAttribute('data-chatgpt-conversation-selection-target')||''))===key);
      if(!key||roots.length!==1)return null;
      candidates=Array.from(roots[0].querySelectorAll('[data-turn-key]')).filter(node=>node.getAttribute('data-turn-key')===identity.turnKey);
      if(candidates.length!==1)return null;
    }else candidates=Array.from(doc.querySelectorAll('article'));
    const matches=candidates.filter(node=>branchMessageText(node)===identity.text);
    return matches.length===1?matches[0]:null;
  }
  async function forwardNativeBranch(source,pending,identity,triggerLabel,actionLabel,sourceDoc){
    const operation=automaticBranches.get(pending)||{source,phase:'opening'};automaticBranches.set(pending,operation);
    let targetDoc=null,targetControl=null;
    try{
      const origin=pending.branchOrigin;
      const valid=()=>state.enabled&&state.panes.includes(source)&&state.panes.includes(pending)&&pending.branchSource===source.id&&branchSourceMatches(source,pending)&&paneNodes.get(source.id)?.iframe?.contentDocument===sourceDoc&&
        (!targetDoc||(paneNodes.get(pending.id)?.iframe?.contentDocument===targetDoc&&Core.conversationKey(targetDoc.location.href)===Core.conversationKey(origin)&&targetControl.isConnected&&findBranchMessage(targetDoc,identity)===targetControl.closest('[data-turn-key], article')));
      async function wait(find){for(let i=0;i<100;i++){if(!valid())throw Error('context');const value=find();if(value)return value;await new Promise(r=>setTimeout(r,50));}throw Error('timeout');}
      const target=await wait(()=>{
        const doc=paneNodes.get(pending.id)?.iframe?.contentDocument;
        if(!doc||Core.conversationKey(doc.location.href)!==Core.conversationKey(origin))return null;
        const message=findBranchMessage(doc,identity);if(!message)return null;
        const buttons=Array.from(message.querySelectorAll('button[aria-haspopup="menu"]')).filter(b=>b.getAttribute('aria-label')===triggerLabel&&!b.disabled&&b.getClientRects().length);
        return buttons.length===1?buttons[0]:null;
      });
      const doc=target.ownerDocument;targetDoc=doc;targetControl=target;
      // Radix triggers can listen to pointerdown instead of click. Its native
      // keyboard path opens either variant without synthesizing a pointer sequence.
      if(identity.turnKey!==null)target.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
      else target.click();
      const linkedMenu=trigger=>{
        const controls=(trigger.getAttribute('aria-controls')||'').split(/\s+/);
        const menus=Array.from(doc.querySelectorAll('[role="menu"]')).filter(menu=>menu.getClientRects().length&&
          ((trigger.id&&(menu.getAttribute('aria-labelledby')||'').split(/\s+/).includes(trigger.id))||(menu.id&&controls.includes(menu.id))));
        return menus.length===1?menus[0]:null;
      };
      const items=menu=>Array.from(menu.querySelectorAll('[role="menuitem"]')).filter(item=>item.closest('[role="menu"]')===menu&&item.getAttribute('aria-disabled')!=='true'&&!item.disabled);
      const branchItem=item=>Core.isBranchLabel((item.textContent||'').trim());
      const finalItems=menu=>items(menu).filter(item=>item.getAttribute('aria-haspopup')!=='menu'&&branchItem(item)&&(!actionLabel||(item.textContent||'').trim()===actionLabel));
      const choice=await wait(()=>{
        const menu=linkedMenu(target);if(!menu)return null;
        const actions=finalItems(menu);
        const submenus=items(menu).filter(item=>item.getAttribute('aria-haspopup')==='menu'&&/^(?:会話を分岐する|分岐|Branch|Branch conversation|Branch in new chat)$/i.test((item.textContent||'').trim()));
        if(actions.length>1||submenus.length>1||(actions.length&&submenus.length))throw Error('ambiguous branch menu');
        return actions.length===1?{action:actions[0]}:submenus.length===1?{submenu:submenus[0]}:null;
      });
      let action=choice.action;
      if(choice.submenu){
        const parent=choice.submenu;if(!valid())throw Error('context');
        parent.focus();parent.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',bubbles:true,cancelable:true}));
        action=await wait(()=>{
          const menu=linkedMenu(parent);if(!menu)return null;
          const actions=finalItems(menu);if(actions.length>1)throw Error('ambiguous branch action');
          return actions.length===1?actions[0]:null;
        });
      }
      if(!action?.isConnected||!valid())throw Error('branch action');
      operation.phase='submitted';updateBranchNotice(pending);
      action.click(); // Exactly one native request; never retry an uncertain submission.
      // Keep the source locked through asynchronous navigation/lineage adoption.
      setTimeout(()=>{
        if(!state.panes.includes(pending)||!pending.branchSource)return;
        checkBranchLocation(pending);
        if(pending.branchSource&&automaticBranches.get(pending)===operation){operation.phase='uncertain';updateBranchNotice(pending);}
      },30000);
    }catch{
      if(operation.phase!=='submitted'){
        operation.phase='failed';
        if(activeBranchRequests.get(source)===pending){activeBranchRequests.delete(source);nativeBranchForwards.delete(source);}
        if(state.panes.includes(pending))renderPane(pending);
        if(state.panes.includes(source)&&state.panes.includes(pending))setStatus('分岐メニューを開けませんでした。',true);
      }
    }
  }
  function finishBranch(p,raw){
    const url=Core.chatUrl(raw),key=Core.conversationKey(url),source=state.panes.find(x=>x.id===p.branchSource);
    if(!source||!key||key===Core.conversationKey(p.branchOrigin))return false;
    if(!branchSourceMatches(source,p)){setStatus('元の会話が変わったか確認できないため、分岐先の配置を中止しました。',true);return false;}
    const existing=state.panes.find(x=>x!==p&&!x.branchSource&&Core.conversationKey(paneSourceUrl(x)?.url)===key);
    if(existing){
      finishAutomaticBranch(source,p);reorderPane(existing.id,source.id,true);selectConversation(existing);
      setStatus('分岐先は既存の列を隣へ移動しました。準備列は入力保護のため残しています。不要なら×で閉じてください。');return true;
    }
    // Adopt the existing document, never reload the resulting branch.
    finishAutomaticBranch(source,p);
    p.url=url;delete p.branchSource;delete p.branchOrigin;branchActions.delete(p);
    p.titleMode='native';p.title='ChatGPT チャット';
    reorderPane(p.id,source.id,true);renderPane(p);selectConversation(p);safeSave();
    setStatus('元の列の隣に分岐しました。');return true;
  }
  // Native branch attribution is durable DOM evidence, unlike a short-lived click
  // token. Scope it to the currently displayed conversation, never sidebar links.
  function hasNativeBranchEvidence(doc,href,origin){
    const key=Core.conversationKey(href),sourceKey=Core.conversationKey(origin);
    if(!doc||!key||key===sourceKey||Core.conversationKey(doc.location?.href)!==key)return false;
    const roots=Array.from(doc.querySelectorAll('[data-chatgpt-conversation-selection-target][data-thread-find-target="conversation"]'))
      .filter(el=>Core.conversationKey(Core.ORIGIN+'/c/'+encodeURIComponent(el.getAttribute('data-chatgpt-conversation-selection-target')||''))===key);
    if(roots.length!==1)return false;
    const root=roots[0];
    return Array.from(root.querySelectorAll('[data-talvt-turn-state="complete"] a[dir="auto"][data-discover="true"][href]')).some(link=>{
      if(Core.conversationKey(link.href)!==sourceKey||link.closest('[data-chatgpt-conversation-selection-target]')!==root)return false;
      const footer=link.parentElement;
      if(!footer||footer.querySelectorAll('a[href]').length!==1)return false;
      const continuation=Array.from(footer.childNodes).filter(node=>node.nodeType===3).map(node=>node.textContent).join('').trim();
      if(continuation!=='からの続き')return false;
      return Array.from(footer.querySelectorAll('svg use')).some(icon=>(icon.getAttribute('href')||'').split('#')[1]==='codex-icon-arrow-branch-light-16');
    });
  }
  function checkBranchLocation(p){
    if(!p.branchSource||!state.panes.includes(p))return;
    updateBranchNotice(p);
    const action=branchActions.get(p);
    if(action&&Date.now()>action.expires)branchActions.delete(p);
    try{
      const frame=paneNodes.get(p.id)?.iframe,href=frame?.contentWindow.location.href;
      const key=Core.conversationKey(href);
      if(!key){branchActions.delete(p);return;}
      if(key===Core.conversationKey(p.branchOrigin))return;
      // A distinct URL or recent click alone cannot prove this is the branch.
      // Always require native attribution to the exact original conversation.
      if(hasNativeBranchEvidence(frame.contentDocument,href,p.branchOrigin)){
        branchActions.delete(p);finishBranch(p,href);
      }
    }catch{branchActions.delete(p);}
  }
  function importBranchUrl(p){
    const raw=prompt('本体で作成した分岐先の会話URLを指定してください。別タブで開いた場合に使います。');
    if(raw===null)return;
    const url=Core.chatUrl(raw),source=state.panes.find(x=>x.id===p.branchSource);
    if(!source||!url||Core.conversationKey(url)===Core.conversationKey(p.branchOrigin)){setStatus('元とは異なる会話URLが必要です。',true);return;}
    // URL import adds/reuses a separate pane, preserving any preparation input too.
    if(!branchSourceMatches(source,p)){setStatus('元の会話が変わったか確認できないため、URL取込を中止しました。',true);return;}
    let target=findConversation(url);
    if(Core.isProvisionalChat(url)&&(!target||Core.conversationKey(liveBranchSourceUrl(target))!==Core.conversationKey(url))){setStatus('この仮URLの既存表示が見つかりません。別の列で開き直せる保証がないため、保存済みURLになってから取り込んでください。',true);return;}
    if(!target){addPane(url,'ChatGPT チャット',true);target=findConversation(url);}
    if(!target)return;
    reorderPane(target.id,source.id,true);selectConversation(target);
    setStatus('指定した会話を元列の隣に配置しました。準備列は必要に応じて×で閉じてください。');
  }

  function canDeferRestoredPane(p) {
    // Only saved server conversations without pending local work qualify.
    // A prepared branch needs its source's live document for identity checks.
    return p.folded===true&&!p.newChat&&!p.branchSource&&!p.branchOrigin&&
      Core.conversationKey(p.url)?.startsWith('chat:')&&!Core.isProvisionalChat(p.url)&&
      !p.draft&&!(p.draftBackups||[]).some(Boolean)&&
      !state.panes.some(other=>other.branchSource===p.id)&&!paneNodes.get(p.id)?.iframe;
  }

  function deferRestoredPane(p) {
    // Recovery must be available even for parked/authentication/loading panes
    // whose native composer has not mounted. Existing live panes never enter here.
    Core.holdDraftForRecovery(p);
    if(canDeferRestoredPane(p))deferredRestoredPanes.add(p);
  }

  function shouldBuildPaneFrame(p) {
    if(!p.url||!p.visible||!state.enabled)return false;
    if(deferredRestoredPanes.has(p)){
      if(canDeferRestoredPane(p))return false;
      deferredRestoredPanes.delete(p);
    }
    return true;
  }

  function renderPane(p) {
    let entry = paneNodes.get(p.id);
    if (entry) {
      updateBranchNotice(p);
      if(entry.branchButton){entry.branchButton.textContent=automaticBranches.has(p)?(automaticBranches.get(p).phase==='failed'?'分岐失敗':'分岐中…'):p.branchSource?'分岐先URL':'分岐';entry.branchButton.title=p.branchSource?'分岐の作成状況':'最後の完了した回答から新しいチャットに分岐';entry.branchButton.disabled=automaticBranches.has(p);}
      entry.root.hidden = !p.visible;
      entry.root.style.width = `${getPaneWidth(p)}px`;
      if(!editingPaneTitle(entry)&&!titleRenames.has(Core.conversationKey(p.url)))entry.title.value = p.title;
      if (!entry.iframe && shouldBuildPaneFrame(p)) {
        // Filling an empty pane is safe. Existing loaded frames are never replaced.
        entry.iframe = buildFrame(p, entry.main, entry.foot);
      }
      applyColumnWidths();return;
    }
    const root = create('article', 'pane');
    root.style.width = `${getPaneWidth(p)}px`;
    root.hidden = !p.visible;
    const spine=button('','列を折りたたむ / 展開',()=>setPaneFolded(p,!p.folded),'pane-spine');
    spine.appendChild(create('span','spine-title'));root.appendChild(spine);
    const foldedGrip=button('⠿','列をドラッグで移動',()=>{state.activeId=p.id;markActive();},'pane-folded-grip');root.appendChild(foldedGrip);
    const restoreButton=button('□','この列を元の幅に復元',()=>setPaneFolded(p,false),'pane-restore');restoreButton.setAttribute('aria-label','この列を復元');root.appendChild(restoreButton);
    const foldedCloseButton=button('×','この縮小タブを閉じる',event=>{
      event.stopImmediatePropagation();closePane(p);
      const next=paneNodes.get(state.activeId);
      (state.panes.find(x=>x.id===state.activeId)?.folded?next?.restoreButton:next?.foldButton)?.focus();
      if(!next)launcher?.focus();
    },'pane-folded-close');foldedCloseButton.setAttribute('aria-label',`${p.title} の縮小タブを閉じる`);root.appendChild(foldedCloseButton);
    const head = create('div', 'pane-head');
    const grip=button('⠿','列をドラッグで移動',()=>{state.activeId=p.id;markActive();},'pane-control drag-grip');head.appendChild(grip);
    const index = create('span', 'pane-index', String(state.panes.indexOf(p) + 1));
    head.appendChild(index);
    const title = create('input', 'pane-title');
    title.type = 'text'; title.maxLength = 100; title.value = p.title;
    title.title = 'ChatGPTの会話名を変更（保存済み会話のみ）。空欄で既存の表示名を解除して自動同期';
    title.setAttribute('aria-label', 'ChatGPTの会話名');
    title.addEventListener('change', () => { void renamePaneTitle(p,title); });
    title.addEventListener('blur',()=>syncNativeTitles());
    title.addEventListener('focus', () => { state.activeId = p.id; markActive(); });
    head.appendChild(title);
    const foot=create('span','pane-status');setPaneStatus(foot,'会話URL未指定');head.appendChild(foot);
    const reloadButton=button('↻','この列だけを再読み込み。端末間の同期は保証しません。',()=>reloadPane(p),'pane-control pane-reload');reloadButton.setAttribute('aria-label','この列を更新');head.appendChild(reloadButton);
    const detachButton=button('↗','会話を新規ウィンドウで開く。元の列は折りたたんで保持',()=>detachPane(p),'pane-control pane-detach');detachButton.setAttribute('aria-label','新規ウィンドウ');head.appendChild(detachButton);
    const linkButton=button('リンク','このタブのURLをコピー',()=>copyPaneUrl(p),'pane-control pane-link');linkButton.setAttribute('aria-label','このタブのURLをコピー');head.appendChild(linkButton);
    const nativeButton=button('…','ChatGPTの会話メニューを開く',()=>openPaneNativeMenu(p),'pane-control pane-more');nativeButton.setAttribute('aria-label','ChatGPTの会話メニューを開く');head.appendChild(nativeButton);
    const branchButton=button(automaticBranches.has(p)?'分岐中…':p.branchSource?'分岐先URL':'分岐',p.branchSource?'分岐の作成状況':'最後の完了した回答から新しいチャットに分岐',()=>p.branchSource?importBranchUrl(p):startBranch(p),'pane-control pane-branch');branchButton.disabled=automaticBranches.has(p);head.appendChild(branchButton);
    const foldButton=button('_','この列を折りたたむ（ページと入力を保持）',()=>setPaneFolded(p,true),'pane-control pane-fold');foldButton.setAttribute('aria-label','この列を折りたたむ');head.appendChild(foldButton);
    const wideButton=button('↔','レビュー・分割画面用にこの列だけ広げる',()=>toggleSplitWidth(p),'pane-control');wideButton.setAttribute('aria-label','この列を広げる');wideButton.setAttribute('aria-pressed','false');head.appendChild(wideButton);
    const closeButton=button('×','この列を閉じる。直近1列は30秒間だけUndo用に保持',()=>closePane(p),'pane-control pane-close');closeButton.setAttribute('aria-label','この列を閉じる');head.appendChild(closeButton);
    root.appendChild(head);
    const branchNotice=create('div','branch-notice');branchNotice.setAttribute('role','status');root.appendChild(branchNotice);
    const main = create('div', 'pane-main');
    let iframe;
    if (shouldBuildPaneFrame(p)) iframe = buildFrame(p, main, foot);
    else if (p.url) main.appendChild(create('div', 'empty', '列を表示すると、このチャットを読み込みます。'));
    else main.appendChild(create('div', 'empty', '左の履歴からチャットをクリックしてください。\n\n会話は常に右端へ追加します。'));
    root.appendChild(main);
    const resizer = create('div', 'resize');
    resizer.title = 'ドラッグでこの列の幅を変更';
    resizer.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      if (settings.equalizeColumns && !isSplitWide(p)) { setStatus('等分モード中です。ドラッグで変更するには「等分: OFF」にしてください。'); return; }
      event.preventDefault(); resizer.setPointerCapture(event.pointerId);
      const start = event.clientX, initial = getPaneWidth(p);
      const move = e => {
        if(!resizeSplitWidth(p,initial+(e.clientX-start))){
          p.autoWidth=false;
          p.width = Core.boundedNumber(initial + (e.clientX - start), initial, 320, originalMaxWidth);
        }
        root.style.width = `${getPaneWidth(p)}px`;
      };
      const stop = () => {
        resizer.removeEventListener('pointermove', move);
        resizer.removeEventListener('pointerup', stop);
        resizer.removeEventListener('pointercancel', stop);
        safeSave();
      };
      resizer.addEventListener('pointermove', move);
      resizer.addEventListener('pointerup', stop);
      resizer.addEventListener('pointercancel', stop);
    });
    root.appendChild(resizer);
    root.addEventListener('pointerdown', event => {
      if (event.target === title) return;
      state.activeId = p.id; markActive();
    });
    scroller.appendChild(root);
    paneNodes.set(p.id, { root, iframe, title, main, foot, index, grip, spine, foldButton, restoreButton, foldedCloseButton, foldedGrip, wideButton, branchButton, branchNotice });
    updateBranchNotice(p);
    attachPaneDrag(root,[grip,foldedGrip],p);syncPaneOrder();applyColumnWidths();
  }

  // A request owns its exact live iframe/document. It never navigates a pane or
  // silently turns a failed server rename into a persistent local display alias.
  const titleRenames=new Map();
  async function renamePaneTitle(p,title){
    const key=Core.conversationKey(p.url),entry=paneNodes.get(p.id);
    if(titleRenames.has(key)){title.value=p.title;setStatus('この会話の名前を変更中です。完了をお待ちください。',true);return;}
    const requested=title.value.trim();
    if(!requested){
      p.titleMode='native';p.title=nativeTitles.get(key)||p.title;title.value=p.title;
      applyColumnWidths();safeSave();syncOverlay();return;
    }
    if(requested===p.title&&p.titleMode==='native')return;
    const frame=entry?.iframe;
    let doc;
    try{doc=frame?.contentDocument;}catch{/* Origin checks below fail closed. */}
    const valid=()=>{try{return state.enabled&&state.panes.includes(p)&&paneNodes.get(p.id)===entry&&
      entry.iframe===frame&&frame?.isConnected&&p.visible&&!p.folded&&
      Core.conversationKey(p.url)===key&&frame.contentDocument===doc&&
      window.CGWWTitleRename?.savedKey(frame.contentWindow.location.href)===key;
    }catch{return false;}};
    if(!window.CGWWTitleRename?.savedKey(p.url)||p.branchSource||!doc||!valid()){
      title.value=p.title;setStatus('このタブでは会話名を変更できません。保存済みの通常会話・プロジェクト会話を開くか、ChatGPT本体の名前変更を使ってください。表示名は変更していません。',true);return;
    }
    const token={};titleRenames.set(key,token);title.readOnly=true;title.setAttribute('aria-busy','true');
    setStatus('ChatGPTの会話名を変更しています…');
    try{
      nativeTitles.observe(doc,readNativeTitles(doc,key));
      await window.CGWWTitleRename.rename({doc,key,title:Core.normalizeTitle(requested),valid,
        readTitle:()=>readNativeTitles(doc,key).get(key)});
      if(!valid())throw Object.assign(Error('context'),{submitted:true});
      nativeTitles.observe(doc,readNativeTitles(doc,key));
      nativeTitles.confirm(key,Core.normalizeTitle(requested));
      p.title=Core.normalizeTitle(requested);p.titleMode='native';
      setStatus('ChatGPT画面で新しい会話名を確認しました。');
    }catch(error){
      setStatus(error?.submitted?
        '名前変更の保存結果を確認できませんでした。自動再試行はしません。ChatGPT本体で会話名を確認してください。':
        '名前変更を完了できませんでした。ChatGPT本体の会話メニューで変更してください。表示名は変更していません。',true);
    }finally{
      if(titleRenames.get(key)===token)titleRenames.delete(key);
      title.readOnly=false;title.removeAttribute('aria-busy');title.value=p.title;
      syncNativeTitles();applyColumnWidths();safeSave();syncOverlay();
    }
  }

  function paneSourceUrl(p) {
    const frame=paneNodes.get(p.id)?.iframe;
    try {const current=Core.paneUrl(frame?.contentWindow?.location?.href);if(current)return {url:current,saved:false};}catch{/* Saved URL remains available without crossing origins. */}
    const saved=Core.paneUrl(p.url);return saved?{url:saved,saved:true}:null;
  }

  async function copyPaneUrl(p) {
    const result=paneSourceUrl(p);
    if(!result){setStatus('未送信チャットには固有の会話URLがありません。',true);return;}
    const suffix=result.saved?'（保存済みURL）':'';
    try{if(!navigator.clipboard?.writeText)throw Error('unavailable');await navigator.clipboard.writeText(result.url);setStatus((Core.gptUrl(result.url)?'GPTページ':'会話')+'のURLをコピーしました。'+suffix);}
    catch{prompt('URLをコピーしてください。'+suffix,result.url);}
  }

  function openPaneNativeMenu(p) {
    try {
      const frame=paneNodes.get(p.id)?.iframe,doc=frame?.contentDocument;
      if(!doc||!Core.paneKey(p.url)||frame.contentWindow.location.origin!==Core.ORIGIN||Core.paneKey(frame.contentWindow.location.href)!==Core.paneKey(p.url))throw Error('unavailable');
      // Only explicitly named conversation controls, never generic ellipsis/menu buttons.
      const names=new Set(['Conversation options','Open conversation options','Chat options','Chat actions','会話のオプション','チャットのオプション','チャットのアクション']);
      let currentTitle;try{currentTitle=readNativeTitles(doc,Core.conversationKey(p.url)).get(Core.conversationKey(p.url));}catch{/* A named header control can still be used without a sidebar. */}
      const candidates=Array.from(doc.querySelectorAll('header button[aria-haspopup], [role="banner"] button[aria-haspopup]')).filter(b=>(names.has(b.getAttribute('aria-label'))||(currentTitle&&b.getAttribute('aria-haspopup')==='menu'&&b.closest?.('header[data-app-shell-titlebar="true"]')&&(b.textContent||'').trim()===currentTitle))&&!b.disabled&&b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
      if(candidates.length!==1)throw Error('ambiguous');
      const trigger=candidates[0];trigger.focus?.();
      if(doc.defaultView?.KeyboardEvent&&trigger.dispatchEvent)trigger.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
      else trigger.click();return true;
    }catch{setStatus('この画面のChatGPT会話メニューは確認できません。元画面の「…」を使用してください。',true);return false;}
  }

  function reloadPane(pane) {
    const entry=paneNodes.get(pane.id);if(!entry?.iframe)return;
    // Confirm attachment/streaming limits; save only supported composer text.
    if(!confirm('この列を更新します。保存テキストは「退避テキスト」から手動で回収できます。入力欄へは自動挿入しません。添付ファイル・生成中の状態は復元できない場合があります。続けますか？'))return;
    entry.iframe._cgwwDraftRecovery?.capture();safeSave();
    setPaneStatus(entry.foot,'この列を再読み込み中');
    try{entry.iframe.contentWindow.location.reload();}catch{entry.iframe.src=pane.url;}
  }

  function actionState() {
    return {ok:true,enabled:state.enabled,equalizeColumns:settings.equalizeColumns,paneWidth:settings.paneWidth,maxWidth:originalMaxWidth,contentWidthDetected,visibleCount:state.panes.filter(p=>p.visible).length,totalCount:state.panes.length,hiddenPanes:state.panes.filter(p=>!p.visible).map(p=>({id:p.id,title:p.title}))};
  }

  function handleAction(message,sender,reply) {
    if(message?.type!=='CGWW_ACTION')return;
    if(sender?.id!==chrome.runtime.id||sender?.url!==chrome.runtime.getURL('popup.html')||sender?.tab){reply({ok:false,error:'許可されていない操作元です。'});return;}
    try{
      switch(message.action){
        case 'status':break;
        case 'memory':openMemoryPanel();break;
        case 'enable':setEnabled(true);break;
        case 'disable':setEnabled(false);break;
        case 'add':if(!state.enabled)throw Error('横並びを開始してください。');addNewChat();break;
        case 'width':settings.nativePaneWidth=false;settings.paneWidth=Core.boundedNumber(message.value,settings.paneWidth,320,originalMaxWidth);for(const p of state.panes){p.width=settings.paneWidth;p.autoWidth=settings.nativePaneWidth;}applyColumnWidths();savePrefs();safeSave();break;
        case 'equal':setEqualize(message.value===true);break;
        case 'addUrl':if(!state.enabled)throw Error('横並びを開始してください。');if(!Core.paneUrl(message.url))throw Error('有効なChatGPT会話URLを指定してください。');assignToActive(message.url,'追加したチャット');break;
        case 'restore':{const p=state.panes.find(p=>p.id===message.paneId&&!p.visible);if(!p)throw Error('復帰する列が見つかりません。');p.visible=true;state.activeId=p.id;renderPane(p);markActive();applyColumnWidths();safeSave();break;}
        default:throw Error('未対応の操作です。');
      }
      syncOverlay();reply(actionState());
    }catch(error){reply({ok:false,error:error.message||'操作に失敗しました。'});}
  }

  function markActive() {
    paneNodes.forEach((entry, id) => entry.root.classList.toggle('active', id === state.activeId));
    syncOverlay(); safeSave();
  }

  const nativeTitles=Core.createTitleTracker();
  function editingPaneTitle(entry){return !!entry?.title&&(shadow?.activeElement===entry.title||document.activeElement===entry.title);}
  function readNativeTitles(doc,onlyKey){
    const values=new Map(),conflicts=new Set();
    for(const nav of doc.querySelectorAll(SIDE_NAV))for(const link of nav.querySelectorAll('a[href]')){
      const key=Core.conversationKey(link.href);if(!key||(onlyKey&&key!==onlyKey))continue;
      // Accessible labels may describe an action rather than the conversation.
      // Read visible link content, excluding nested menu controls and decorations.
      const label=link.cloneNode(true);
      for(const control of label.querySelectorAll('button,[role="button"],svg,[aria-hidden="true"],input'))control.remove();
      const raw=(label.textContent||'').trim();if(!raw)continue;
      const title=Core.normalizeTitle(raw);
      if(values.has(key)&&values.get(key)!==title)conflicts.add(key);else values.set(key,title);
    }
    for(const key of conflicts)values.delete(key);return values;
  }
  function syncNativeTitles(){
    if(extensionStopped||!initialized)return;
    for(const p of [...state.panes])if(p.branchSource)checkBranchLocation(p);
    nativeTitles.observe(document,readNativeTitles(document),true);
    for(const p of state.panes){
      const frame=paneNodes.get(p.id)?.iframe;
      if(frame)syncNewChatLocation(frame);
      try{
        const doc=frame?.contentDocument,key=Core.conversationKey(p.url);
        if(doc&&key&&Core.conversationKey(doc.location.href)===key)nativeTitles.observe(doc,readNativeTitles(doc,key));
      }catch{/* Cross-origin or navigating documents are not title authorities. */}
    }
    let changed=false;
    for(const p of state.panes){
      const entry=paneNodes.get(p.id);
      if(Core.applyNativeTitle(p,nativeTitles.get(Core.conversationKey(p.url)),editingPaneTitle(entry)||titleRenames.has(Core.conversationKey(p.url))))changed=true;
      if(entry?.title&&!editingPaneTitle(entry)&&!titleRenames.has(Core.conversationKey(p.url)))entry.title.value=p.title;
      if(entry?.iframe)entry.iframe.title=`ChatGPT: ${p.title}`;
    }
    if(changed){applyColumnWidths();syncOverlay();safeSave();}
  }

  function stopInvalidatedExtension() {
    if(extensionStopped)return;
    extensionStopped=true;state.enabled=false;clearMainSidebar();
    memoryPanel?.dialog.close();memoryPanel?.dialog.remove();memoryPanel=null;
    clearInterval(titleSyncTimer);clearTimeout(contentLayoutTimer);contentLayoutTimer=null;
    returnObserver?.disconnect();returnObserver=null;geometryObserver?.disconnect();contentLayoutObserver?.disconnect();
    hideControlTooltip();stopNativeMenuWatch();stopMasterWatch();restoreSidebarBeforeSplit();
    if(panel)panel.hidden=true;if(overlay)overlay.hidden=true;if(overlayMenu)overlayMenu.hidden=true;
    if(sidebarHandle)sidebarHandle.hidden=true;
    returnHost?.remove();
    // Retain hidden iframe documents: disabling must not discard live drafts/files.
    if(host)host.style.setProperty('display','none','important');
  }

  function checkExtensionContext() {
    try{if(chrome.runtime?.id){syncNativeTitles();return;}}catch{/* Chrome invalidated this isolated world. */}
    stopInvalidatedExtension();
  }

  async function initialize() {
    if(initializing||initialized)return;initializing=true;
    const detached=await window.CGWWDetached?.boot;
    if(detached?.detached||detached?.blocked){initializing=false;return;}
    let loadError=false;
    try {
      const obj = await chrome.storage.local.get(PREF_KEY);
      settings = Core.normalizeSettings(obj?.[PREF_KEY]);
    } catch { /* keep safe defaults */ }
    try {
      let stored=null;
      try{const raw=sessionStorage.getItem(SESSION_KEY);if(raw)stored=JSON.parse(raw);}catch{/* Keep durable recovery available when session JSON is corrupt. */}
      try{
        if(detached?.workspaceId)stored=null;
        const loaded=await durableRequest({action:'load',id:detached?.workspaceId||stored?.workspaceId});
        autoRestored=!stored&&!!loaded.snapshot;
        workspaceId=loaded.id;durableToken=loaded.token;
        if(loaded.snapshot&&(!stored||loaded.snapshot.savedAt>=(stored.savedAt||0)))stored=loaded.snapshot;
        if(stored)stored={...stored,workspaceId:loaded.id};
      }catch{loadError=true;}
      if (stored) {
        workspaceId=typeof stored.workspaceId==='string'?stored.workspaceId:newId();
        if(stored.schemaVersion===2&&stored.settings)settings=Core.normalizeSettings(stored.settings);
        closedPanes = Core.normalizeSessionPanes(stored?.closedPanes).filter(p=>p.url).map(p=>({...p,id:newId()}));
        state.enabled = stored?.enabled === true;
        state.panes = Core.restoreWorkspacePanes(stored?.panes,newId);
        state.panes.forEach(deferRestoredPane);
        state.activeId = state.panes[Core.restoredActiveIndex(stored,state.panes)]?.id || null;
        if(Number.isFinite(stored?.overlayPosition?.x)&&Number.isFinite(stored?.overlayPosition?.y))overlayPosition={x:stored.overlayPosition.x,y:stored.overlayPosition.y};
      }
    } catch { /* corrupted session data: keep empty state, do not remove existing storage */ }
    chrome.runtime?.onMessage?.addListener((message,sender)=>{
      if(message?.type==='CGWW_REFRESH_MAIN_SIDEBAR'&&sender.id===chrome.runtime.id&&!sender.tab)
        void refreshMainSidebar();
    });
    window.addEventListener('pageshow',event=>{if(event.persisted)void refreshMainSidebar();});
    await refreshMainSidebar();
    makeUI();
    for (const p of state.panes) renderPane(p);
    applyColumnWidths(); markActive();
    if (state.enabled) setEnabled(true,true);
    initializing=false;initialized=true;
    syncNativeTitles();
    titleSyncTimer=window.setInterval(checkExtensionContext,1500);
    if(state.panes.length||closedPanes.length)safeSave();
    if(loadError)setStatus('ブラウザ再起動用の保存を開始できませんでした。このタブ内の復元のみ利用できます。',true);
    // Register only a capture listener. Disabled state leaves all ChatGPT links untouched.
    window.addEventListener('pagehide',captureDrafts);
    window.addEventListener('beforeunload',captureDrafts);
    for(const type of ['pointerdown','mousedown','click','keydown','keyup'])window.addEventListener(type,blockNativeSidebarClose,true);
    window.addEventListener('click', handleHistoryClick, true);
    chrome.runtime?.onMessage?.addListener(handleAction);
    chrome.runtime?.onMessage?.addListener((m,s,reply)=>{
      if(m?.type!=='CGWW_INTEGRATE')return;
      if(s.id!==chrome.runtime.id||s.tab||m.workspaceId!==workspaceId||!Core.paneUrl(m.url)){reply({ok:false});return;}
      (async()=>{
        try{
          const existing=findConversation(m.url);
          if(!existing&&state.panes.length>=200)throw Error('200列が上限です。不要な列を閉じてから再試行してください。');
          setEnabled(true);if(existing)selectConversation(existing);else addPane(m.url,m.title,true);
          if(!findConversation(m.url))throw Error('統合をキャンセルしました。');
          captureDrafts();if(!await flushWorkspace())throw Error('元画面の保存に失敗しました。再試行してください。');
          reply({ok:true});
        }catch(e){reply({ok:false,error:e.message});}
      })();return true;
    });
    chrome.storage?.onChanged?.addListener((changes,area)=>{if(area==='local'&&changes[PREF_KEY])applyPreferences(changes[PREF_KEY].newValue);});
  }

  // Accessible in the extension's isolated DevTools context only.
  if(window.CGWWMemoryDebug)window.CGWWDebug=window.CGWWMemoryDebug.create(()=>({
    document,host,dialog:memoryPanel?.dialog,enabled:state.enabled,performance:window.performance,
    panes:state.panes,entries:paneNodes,undo:lastClosed,
    resources:{saveInFlight,savePending:!!pendingSnapshot,saveProblem,
      masterObserver:!!masterObserver,contentLayoutObserver:!!contentLayoutObserver,
      nativeMenuMarks:nativeMenuMarks.size,closeLocks:nativeCloseLocks.size,
      titleTimer:titleSyncTimer!==null,undoTimer:undoTimer!==null}
  }),window);

  void initialize();
})();
