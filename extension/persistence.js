/* Extension-local durable workspaces. Serialized claims reject stale documents. */
(function(root){
  'use strict';
  const Core=root.CGWWCore||(typeof require==='function'?require('./core.js'):null);
  const PREFIX='cgww.workspace.',OWNERS='cgww.workspaceOwners',GROUP_PREFIX='cgww.group.';
  const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
  const hostIdentity=value=>{try{const url=new URL(value);return url.origin+'|'+(url.searchParams.get('hostId')||'');}catch{return null;}};
  function snapshot(raw,id,newId){
    if(!raw||!Array.isArray(raw.panes))throw Error('Invalid workspace');
    const panes=Core.restoreWorkspacePanes(raw.panes,newId);
    return {schemaVersion:2,workspaceId:id,savedAt:Date.now(),settings:Core.normalizeSettings(raw.settings),enabled:raw.enabled===true,
      panes,closedPanes:Core.normalizeSessionPanes(raw.closedPanes).filter(p=>p.url).map(({url,title,width,newChat,autoWidth,titleMode})=>({url,title,width,...(titleMode?{titleMode}:{}),...(newChat?{newChat:true}:{}),...(typeof autoWidth==='boolean'?{autoWidth}:{})})),
      activeIndex:Core.restoredActiveIndex(raw,panes),activeUrl:Core.chatUrl(raw.activeUrl),
      overlayPosition:Number.isFinite(raw.overlayPosition?.x)&&Number.isFinite(raw.overlayPosition?.y)?{x:raw.overlayPosition.x,y:raw.overlayPosition.y}:null};
  }
  function create(storage,newId=()=>crypto.randomUUID()){
    let queue=Promise.resolve();
    function enqueue(operation){
      const task=queue.then(operation);
      // Keep a rejected operation visible to its caller without blocking later work.
      queue=task.catch(()=>{});
      return task;
    }
    function requireOwner(owners,message,tabId){
      const owner=owners[tabId];
      if(!owner||owner.token!==message.token||owner.id!==message.id)throw Error('Stale workspace writer');
      return owner;
    }
    async function run(message,tabId,hostUrl){
      const owners=(await storage.session.get(OWNERS))[OWNERS]||{};
      if(message.action==='load'){
        let id=validId(message.id)?message.id:null;
        if(!id){
          const all=await storage.local.get(null),claimed=new Set(Object.entries(owners).filter(([tab])=>Number(tab)!==tabId).map(([,owner])=>owner.id));
          const previous=Object.entries(all).filter(([key,value])=>key.startsWith(PREFIX)&&hostIdentity(value?.hostUrl)===hostIdentity(hostUrl)&&Array.isArray(value?.panes)&&!claimed.has(value.workspaceId)).map(([,value])=>value).sort((a,b)=>Number(b.hostUrl===hostUrl)-Number(a.hostUrl===hostUrl)||(b.savedAt||0)-(a.savedAt||0))[0];
          id=previous?.workspaceId||newId();
        }
        const saved=(await storage.local.get(PREFIX+id))[PREFIX+id]||null;
        if(Object.entries(owners).some(([tab,owner])=>Number(tab)!==tabId&&owner.id===id))id=newId();
        const token=newId();owners[tabId]={id,token,sequence:0,hostUrl};await storage.session.set({[OWNERS]:owners});
        return {ok:true,id,token,snapshot:saved?{...saved,workspaceId:id}:null};
      }
      if(message.action==='list'){
        const all=await storage.local.get(null);
        return {ok:true,items:Object.entries(all).filter(([key,value])=>(key.startsWith(PREFIX)||key.startsWith(GROUP_PREFIX))&&Array.isArray(value?.panes)).map(([,s])=>({id:s.workspaceId,group:!!s.groupName,title:s.groupName||s.panes[0]?.title||'以前の作業',count:s.panes.length,savedAt:s.savedAt||0})).sort((a,b)=>b.savedAt-a.savedAt)};
      }
      if(message.action==='saveGroup'){
        const owner=requireOwner(owners,message,tabId);
        const base=typeof message.name==='string'?message.name.trim().normalize('NFKC'):'';
        if(!base||base.length>100)throw Error('Invalid group name');
        const all=await storage.local.get(null),names=new Set(Object.entries(all).filter(([key])=>key.startsWith(GROUP_PREFIX)).map(([,value])=>(value.groupName||'').toLocaleLowerCase()));
        let name=base,n=2;while(names.has(name.toLocaleLowerCase())){const suffix=` (${n++})`;name=base.slice(0,100-suffix.length)+suffix;}
        const id=newId(),saved={...snapshot(message.snapshot,id,newId),groupName:name,hostUrl:owner.hostUrl};
        await storage.local.set({[GROUP_PREFIX+id]:saved});return {ok:true,id,name};
      }
      if(message.action==='readGroup'){
        if(!validId(message.id))throw Error('Invalid group ID');
        const saved=(await storage.local.get(GROUP_PREFIX+message.id))[GROUP_PREFIX+message.id];
        return {ok:true,snapshot:saved?{...saved,workspaceId:newId(),savedAt:Date.now()}:null};
      }
      if(message.action==='read'){
        if(!validId(message.id))throw Error('Invalid workspace ID');
        return {ok:true,snapshot:(await storage.local.get(PREFIX+message.id))[PREFIX+message.id]||null};
      }
      if(message.action==='save'){
        const owner=requireOwner(owners,message,tabId);
        if(!Number.isInteger(message.sequence)||message.sequence<=owner.sequence)throw Error('Stale workspace writer');
        const saved={...snapshot(message.snapshot,owner.id,newId),hostUrl:owner.hostUrl};
        await storage.local.set({[PREFIX+owner.id]:saved});
        owner.sequence=message.sequence;await storage.session.set({[OWNERS]:owners});return {ok:true};
      }
      throw Error('Unknown workspace action');
    }
    return {
      handle(message,tabId,hostUrl=Core.ORIGIN+'/'){
        return enqueue(()=>run(message,tabId,hostUrl));
      },
      release(tabId){
        return enqueue(async()=>{
          const owners=(await storage.session.get(OWNERS))[OWNERS]||{};
          delete owners[tabId];
          await storage.session.set({[OWNERS]:owners});
        });
      }
    };
  }
  const api={create,snapshot,PREFIX,OWNERS,GROUP_PREFIX};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CGWWPersistence=api;
})(globalThis);
