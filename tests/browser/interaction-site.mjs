// Independent miniature site backend. Assertions read this state, not extension internals.
export function createSiteModel(contract={}) {
  return {
    contract:{menu:'title',rename:'group',branch:'same-frame',branchEvidence:'observed-ja',...contract},
    chats:{
      fixture001:{id:'fixture001',title:'Fixture Alpha',messages:['Alpha question','Alpha answer','Later message']},
      fixture002:{id:'fixture002',title:'Fixture Beta',messages:['Unrelated beta message']},
    },
    projects:{'g-p-fixture01':{id:'g-p-fixture01',title:'Project Alpha',files:['alpha-resource.txt']},'g-p-fixture02':{id:'g-p-fixture02',title:'Project Beta',files:['beta-resource.txt']}},
    dots:{dot001:{id:'dot001',title:'Synthetic Dot',body:'Dot-only content; not a conversation'}},
    events:[],nextBranch:1,
  };
}
export async function siteAPI(req,res,model) {
  if(!req.url.startsWith('/__site__/'))return false;
  res.setHeader('Content-Type','application/json');
  if(req.method==='GET') {res.end(JSON.stringify(model));return true;}
  let body='';for await(const chunk of req)body+=chunk;
  const input=JSON.parse(body||'{}');
  if(req.url==='/__site__/rename'&&model.chats[input.id]&&typeof input.title==='string'){
    model.events.push({type:'rename',id:input.id,title:input.title});
    if(model.contract.rejectRename){res.statusCode=503;res.end(JSON.stringify({error:'synthetic save rejection'}));return true;}
    model.chats[input.id].title=input.title;res.end(JSON.stringify(model.chats[input.id]));return true;
  }
  if(req.url==='/__site__/branch'&&model.chats[input.id]&&Number.isInteger(input.messageIndex)){
    const source=model.chats[input.id],id='branch'+String(model.nextBranch++).padStart(4,'0');
    const chat={id,title:'Branch of '+source.title,parentId:source.id,messages:source.messages.slice(0,input.messageIndex+1)};
    model.chats[id]=chat;model.events.push({type:'branch',id,sourceId:source.id,messageIndex:input.messageIndex});
    res.end(JSON.stringify(chat));return true;
  }
  res.statusCode=400;res.end(JSON.stringify({error:'unsupported fixture action'}));return true;
}
