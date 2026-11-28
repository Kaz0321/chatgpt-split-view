// Design experiment only. Not loaded by the extension or normal test discovery.
// An earlier document's persisted text has no trustworthy unsent proof.
const crypto=require('node:crypto');
const digest=text=>crypto.createHash('sha256').update(text).digest('hex');
function restoreAmbiguous(state,source){
 if(!source.owner||!source.paneId)throw Error('Stable source identity required');
 const next=structuredClone(state);
 next.candidates??={};
 for(const text of [source.draft,...(source.backups||[])]){
  if(typeof text!=='string'||!text)continue;
  // Identity scopes recovery to the saved pane; text equality is only dedup,
  // NEVER evidence that a message was sent. No root-URL or global text key.
  const key=JSON.stringify([source.owner,source.paneId,digest(text)]);
  if(next.candidates[key]&&next.candidates[key].text!==text)throw Error('Digest collision');
  next.candidates[key]??={owner:source.owner,paneId:source.paneId,text};
 }
 // Return no auto-insertion. Existing live text is not part of this transform.
 return {state:next,autoInsert:null};
}
function copyCandidate(state,key){
 const item=state.candidates?.[key];if(!item)throw Error('Missing candidate');
 // Models explicit copy only: no paste, send or candidate consumption.
 return item.text;
}
module.exports={restoreAmbiguous,copyCandidate};
