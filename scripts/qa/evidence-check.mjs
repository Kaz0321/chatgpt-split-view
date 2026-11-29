import fs from 'node:fs';import path from 'node:path';
import {fileTree,sha256} from './contracts.mjs';
import {validPNG,validateTraces} from './artifact-format.mjs';
export function validateBrowserEvidence(root,report){
 const receipts=fileTree(root,'.').filter(p=>p.endsWith('/receipt.json')&&!p.includes('/attachments/')).map(p=>({file:p,...JSON.parse(fs.readFileSync(path.join(root,p),'utf8'))}));
 const failures=[],traces=[];
 for(const c of report.cases.filter(c=>c.layer==='chromium-local-mv3'&&c.status==='PASS')){
  const matches=receipts.filter(r=>r.caseId===c.id);
  if(!matches.length){failures.push('MISSING_RECEIPT:'+c.id);continue;}
  for(const r of matches){
   if(r.errors?.length||!r.startedAt||!r.endedAt)failures.push('INCOMPLETE_RECEIPT:'+c.id);
   for(const required of ['trace.zip','events.json'])if(!r.artifacts?.some(a=>a.file===required))failures.push('MISSING_ARTIFACT:'+c.id+':'+required);
   if(!r.artifacts?.some(a=>a.file.endsWith('.png')))failures.push('MISSING_SCREENSHOT:'+c.id);
   if(r.mode!=='BASE'&&!r.artifacts?.some(a=>a.file==='extension-runtime.json'))failures.push('MISSING_RUNTIME_IDENTITY:'+c.id);
   for(const a of r.artifacts||[]){const dir=path.dirname(path.join(root,r.file)),full=path.resolve(dir,a.file);if(!full.startsWith(dir+path.sep)||!fs.existsSync(full)||sha256(fs.readFileSync(full))!==a.sha256){failures.push('ARTIFACT_MISMATCH:'+c.id+':'+a.file);continue;}
    if(a.file.endsWith('.png')&&!validPNG(full))failures.push('PNG_FORMAT:'+c.id);
    if(a.file==='trace.zip')traces.push(full);
    if(a.file==='extension-runtime.json'){
     const runtime=JSON.parse(fs.readFileSync(full,'utf8'));
     if(!/^[a-p]{32}$/.test(runtime.extensionId)||JSON.stringify(runtime.files)!==JSON.stringify(r.extensionFiles))failures.push('RUNTIME_RECEIPT_MISMATCH:'+c.id);
     const expected=Object.entries(report.identity?.files||{}).filter(([p])=>p.startsWith('extension/'));
     if(expected.length!==runtime.files.length||expected.some(([p,h])=>runtime.files.find(f=>f.name===p.slice(10))?.sourceSha256!==h))failures.push('RUNTIME_CANDIDATE_MISMATCH:'+c.id);
    }
   }
  }
  c.evidenceReceipts=matches.map(r=>({file:r.file,sha256:sha256(fs.readFileSync(path.join(root,r.file)))}));
 }
 for(const file of validateTraces(traces))failures.push('TRACE_FORMAT:'+path.relative(root,file));
 return {ok:!failures.length,failures};
}
