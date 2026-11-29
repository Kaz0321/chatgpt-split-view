import fs from 'node:fs';import path from 'node:path';import {sha256} from './contracts.mjs';
import {isDeepStrictEqual} from 'node:util';
import {validPNG,validateTraces} from './artifact-format.mjs';
// Independent acceptance obligations. Observations are emitted by native-site assertions,
// not by extension success messages. Changing these obligations requires review.
export const obligations={
 'LIVE-NATIVE':['BASE','OFF','ON'].flatMap(mode=>['search-open-close','search-result','empty-results','keyboard','profile-menu','project-menu','original-view-roundtrip','visibility','normal-click','focus-return','draft-preserved'].map(check=>mode+':'+check)),
 'LIVE-SENT':['app-mode','send-observed-in-native-history','restart-1','restart-2','no-reinsert','no-duplicate-send'],
 'LIVE-UNSENT':['app-mode','restart-1','restart-2','exact-recovery','owner-preserved','no-send'],
 'LIVE-AMBIGUOUS':['app-mode','uncertain-boundary-observed','restart-1','restore-1','restart-2','restore-2','exact-recovery','no-auto-insert','no-auto-send','no-candidate-growth'],
 'LIVE-OLD-GROUP':['app-mode','old-version-fixture','same-text-two-owners','only-one-sent','restart-1','restore-1','restart-2','restore-2','no-reinsert','unsent-preserved','no-candidate-growth'],
 'LIVE-UPGRADE':['same-profile','same-extension-id','same-install-path','baseline-source','candidate-source','groups','pane-order','drafts','settings','manifest-version','permissions'],
 'LIVE-PANES':['add','move','collapse','close-undo','detach-rejoin','resize','drafts','attachments','pane-order'],
 'LIVE-IDENTITY':['new-chat','url-settled','rename','branch','reselect','no-duplicate','owner-preserved'],
 'LIVE-DOTS':['native-entry','content','reselect','no-duplicate','source-preserved'],
 'LIVE-BRANCH':['selected-message','new-url','native-lineage','history-range','source-preserved','draft-preserved'],
 'LIVE-TITLE':['native-history','separate-page','reload','correct-id','other-chat-unchanged','draft-preserved'],
 'LIVE-PROJECT-HOME':['two-projects','ids','headings','resources','original-view-roundtrip','collapse','restart-1','restart-2','no-mixing'],
 'LIVE-CONVERSATION-MENU':['normal','project','correct-chat','cancel','draft-preserved','attachment-preserved','focus-return']
};
export function validateLiveEvidence(live,{sourceHash,testSuiteHash,packageHash},directory){
 for(const [key,value] of Object.entries({sourceHash,testSuiteHash,packageHash}))if(!value||live[key]!==value)throw Error('LIVE_IDENTITY_MISMATCH: '+key);
 if(live.schemaVersion!==2||!live.runId||!live.chromeVersion||!live.testedAt||!live.operator||!Array.isArray(live.cases))throw Error('LIVE_SCHEMA');
 const ids=new Set();for(const c of live.cases){
  if(ids.has(c.id)||!obligations[c.id]||!['PASS','FAIL','BLOCKED','NOT_RUN','FLAKY'].includes(c.status))throw Error('LIVE_CASE');ids.add(c.id);
  if(c.status!=='PASS')continue;
  for(const check of obligations[c.id]){
   const matches=c.observations?.filter(x=>x.check===check)||[];const o=matches[0];
   if(matches.length!==1||o.passed!==true||o.expected===undefined||o.actual===undefined||!Number.isFinite(Date.parse(o.at)))throw Error('LIVE_OBSERVATION_MISSING: '+c.id+':'+check);
   if(o.expected!==true||o.actual!==true||!isDeepStrictEqual(o.expected,o.actual))throw Error('LIVE_OBSERVATION_CONTRADICTED: '+c.id+':'+check);
   if(Date.parse(o.at)<Date.parse(c.startedAt)||Date.parse(o.at)>Date.parse(c.endedAt))throw Error('LIVE_OBSERVATION_TIME: '+check);
   if(/^restart-/.test(check)&&(o.details?.ownedProcessExited!==true||!Number.isInteger(o.details.previousPid)||o.details.previousPid<=0||o.details.previousProfileId!==c.profileId||o.details.currentProfileId!==c.profileId||o.details.previousExtensionId!==c.extensionId||o.details.currentExtensionId!==c.extensionId))throw Error('LIVE_RESTART_MISSING: '+check);
   if(/^restore-/.test(check)&&(!Number.isInteger(o.details?.repeatCount)||o.details.repeatCount<2||!Array.isArray(o.details.candidateCounts)||o.details.candidateCounts.length<2||!o.details.candidateCounts.every(n=>Number.isInteger(n)&&n>=0&&n===o.details.candidateCounts[0])))throw Error('LIVE_RESTORE_MISSING: '+check);
  }
  if(!Number.isFinite(Date.parse(c.startedAt))||!Number.isFinite(Date.parse(c.endedAt))||Date.parse(c.endedAt)<Date.parse(c.startedAt)||!Number.isFinite(Date.parse(live.testedAt))||!/^[a-p]{32}$/.test(c.extensionId)||!/^[a-f0-9]{64}$/.test(c.profileId)||!c.artifacts?.length)throw Error('LIVE_RECEIPT_MISSING');
  for(const suffix of ['trace.zip','.png','receipt.json'])if(!c.artifacts.some(a=>a.file.endsWith(suffix)))throw Error('LIVE_ARTIFACT_MISSING: '+suffix);
  const receipts=[],traces=[];for(const a of c.artifacts){const full=path.resolve(directory,a.file);if(!full.startsWith(path.resolve(directory)+path.sep)||!fs.statSync(full).isFile()||sha256(fs.readFileSync(full))!==a.sha256)throw Error('LIVE_ARTIFACT_MISMATCH');
   if(a.file.endsWith('.png')&&!validPNG(full))throw Error('LIVE_PNG_FORMAT');
   if(a.file.endsWith('trace.zip'))traces.push(full);
   if(a.file.endsWith('receipt.json')){
    const receipt=JSON.parse(fs.readFileSync(full,'utf8'));receipts.push(receipt);
    const receiptProfile=c.id==='LIVE-NATIVE'?c.profileIds?.[receipt.mode]:c.profileId;
    if(!receiptProfile)throw Error('LIVE_RECEIPT_PROFILE');
    for(const [key,expected] of Object.entries({runId:live.runId,sourceHash,testSuiteHash,packageHash,caseId:c.id,profileId:receiptProfile,origin:'https://chatgpt.com',runnerKind:'authenticated-live'}))if(receipt[key]!==expected)throw Error('LIVE_RECEIPT_IDENTITY: '+key);
    if(receipt.mode!=='BASE'&&receipt.extensionId!==c.extensionId)throw Error('LIVE_RECEIPT_IDENTITY: extensionId');
    if(receipt.errors?.length||!receipt.artifacts?.length)throw Error('LIVE_RECEIPT_INCOMPLETE');
    for(const suffix of ['trace.zip','.png','observations.json'])if(!receipt.artifacts.some(a=>a.file.endsWith(suffix)))throw Error('LIVE_RECEIPT_ARTIFACT_MISSING: '+suffix);
    for(const a of receipt.artifacts){const linked=path.resolve(path.dirname(full),a.file);if(!c.artifacts.some(x=>path.resolve(directory,x.file)===linked&&x.sha256===a.sha256))throw Error('LIVE_RECEIPT_LINK_MISSING');}
   }
  }
  if(validateTraces(traces).length)throw Error('LIVE_TRACE_FORMAT');
  const observationFile=c.artifacts.find(a=>a.file.endsWith('observations.json'));if(!observationFile||!isDeepStrictEqual(JSON.parse(fs.readFileSync(path.resolve(directory,observationFile.file))),c.observations))throw Error('LIVE_OBSERVATION_ARTIFACT');
  if(c.id==='LIVE-NATIVE'&&!['BASE','OFF','ON'].every(mode=>receipts.some(r=>r.mode===mode)))throw Error('LIVE_MODE_RECEIPT_MISSING');
  if(obligations[c.id].includes('restart-1')&&![1,2,3].every(epoch=>receipts.some(r=>r.epoch===epoch)))throw Error('LIVE_RESTART_RECEIPTS_MISSING');
  if(obligations[c.id].includes('app-mode')&&!receipts.every(r=>r.windowMode==='app-mode'))throw Error('LIVE_APP_MODE_MISSING');
 }
 return live;
}
