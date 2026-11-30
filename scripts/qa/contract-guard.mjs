import fs from 'node:fs';import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';import path from 'node:path';
import {sha256} from './contracts.mjs';
export function checkContract(root,base){
 if(!/^[0-9a-f]{40}$/.test(base))throw Error('Trusted contract base must be a full commit SHA');
 // Older trusted commits stored the same contracts under qa/.
 const gitRead=p=>{let r=spawnSync('git',['show',`${base}:${p}`],{cwd:root,encoding:'utf8',windowsHide:true});if(r.status!==0&&p.startsWith('tests/qa/'))r=spawnSync('git',['show',`${base}:${p.slice('tests/'.length)}`],{cwd:root,encoding:'utf8',windowsHide:true});return r;};
 const read=p=>{const r=gitRead(p);return r.status===0?JSON.parse(r.stdout):null;};
 const old=read('tests/qa/requirements.json');if(!old)throw Error('Trusted requirements unavailable');
 const current=JSON.parse(fs.readFileSync(path.join(root,'tests/qa/requirements.json'),'utf8'));
 for(const key of ['requirements','liveCases'])for(const q of old[key]){
  const now=current[key].find(n=>n.id===q.id);if(!now)throw Error('REQUIREMENT_REMOVED: '+q.id);
  if(key==='liveCases'&&JSON.stringify(q)!==JSON.stringify(now))throw Error('ACCEPTANCE_CHANGED: '+q.id);
  if(key==='requirements')for(const id of q.liveIds)if(!now.liveIds.includes(id))throw Error('LIVE_GATE_REMOVED: '+id);
 }
 const previous=read('tests/qa/required-cases.json');const oldReport=read('tests/qa/latest-report.json');
 const ids=previous?.ids||oldReport?.cases.filter(c=>!['live-chatgpt','unintegrated-prototype'].includes(c.layer)).map(c=>c.id)||[];
 const currentIds=JSON.parse(fs.readFileSync(path.join(root,'tests/qa/required-cases.json'),'utf8')).ids;
 for(const id of ids.filter(id=>id.startsWith('NODE-')||id.startsWith('GAP-')||oldReport?.cases.find(c=>c.id===id)?.layer==='chromium-local-mv3'||previous))if(!currentIds.includes(id))throw Error('REQUIRED_CASE_REMOVED: '+id);
 const approvalFile=process.env.SV_QA_CONTRACT_APPROVAL;
 const approval=approvalFile?JSON.parse(fs.readFileSync(approvalFile,'utf8')):null;
 for(const [file,key] of [['tests/qa/case-aliases.json','aliasesHash'],['scripts/qa/live-contract.mjs','obligationsHash'],['scripts/qa/artifact-format.mjs','artifactFormatHash']]){
  const before=gitRead(file);const currentBytes=fs.readFileSync(path.join(root,file));
  if(before.status===0&&sha256(before.stdout)===sha256(currentBytes))continue;
  if(!approval||approval.baseCommit!==base||approval[key]!==sha256(currentBytes)||!approval.reviewer||!approval.approvedAt)throw Error('CONTRACT_REVIEW_REQUIRED: '+file);
 }
 return {base,requirements:old.requirements.length,liveCases:old.liveCases.length};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const root=fileURLToPath(new URL('../../',import.meta.url));const base=process.env.SV_QA_CONTRACT_BASE||spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim();console.log(JSON.stringify(checkContract(root,base)));}
