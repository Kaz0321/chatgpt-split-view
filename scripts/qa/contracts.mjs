import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
export const sha256=data=>crypto.createHash('sha256').update(data).digest('hex');
export function fileTree(root,relative){
 const full=path.join(root,relative);if(!fs.existsSync(full))return [];
 if(fs.lstatSync(full).isSymbolicLink())throw Error('QA refuses symbolic source: '+relative);
 return fs.statSync(full).isDirectory()?fs.readdirSync(full).sort().flatMap(n=>fileTree(root,path.posix.join(relative,n))):[relative];
}
export function identity(root){
 const files=Object.fromEntries(['extension','tests','scripts','tests/qa/requirements.json','tests/qa/history-requirements.json','tests/qa/required-cases.json','tests/qa/case-aliases.json','package.json','package-lock.json','playwright.config.mjs','.github/workflows','.agents/skills'].flatMap(p=>fileTree(root,p)).filter(p=>!p.startsWith('tests/docs/')&&(!p.startsWith('tests/qa/')||['tests/qa/requirements.json','tests/qa/history-requirements.json','tests/qa/required-cases.json','tests/qa/case-aliases.json'].includes(p))).map(p=>[p,sha256(fs.readFileSync(path.join(root,p)))]));
 const source=crypto.createHash('sha256');for(const p of fileTree(root,'extension')){source.update(p.slice('extension/'.length)+'\0');source.update(fs.readFileSync(path.join(root,p)));}
 const suite=crypto.createHash('sha256');for(const [p,h] of Object.entries(files).filter(([p])=>!p.startsWith('extension/')).sort()){suite.update(p+'\0'+h);}
 const git=args=>spawnSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true}).stdout?.trim();
 return {sourceHash:source.digest('hex'),testSuiteHash:suite.digest('hex'),files,commit:git(['rev-parse','HEAD'])||null,dirty:!!git(['status','--porcelain']),diffHash:sha256(git(['diff','--binary','HEAD'])||'')};
}
export function acquireLock(file,details={}){
 fs.mkdirSync(path.dirname(file),{recursive:true});let fd;try{fd=fs.openSync(file,'wx');}catch(e){if(e.code==='EEXIST')throw Object.assign(Error('QA profile/run is locked; verify its owner before removing a stale lock'),{code:'RUN_LOCKED'});throw e;}
 const token=crypto.randomUUID();fs.writeFileSync(fd,JSON.stringify({pid:process.pid,token,startedAt:new Date().toISOString(),...details}));fs.closeSync(fd);
 let released=false;return ()=>{if(released)return;if(JSON.parse(fs.readFileSync(file,'utf8')).token!==token)throw Error('QA lock owner changed');fs.unlinkSync(file);released=true;};
}
export function browserStatus(t){
 const results=t.results||[];if(t.status==='flaky'||results.some(r=>r.status!=='passed')&&results.some(r=>r.status==='passed'))return 'FLAKY';
 if(t.expectedStatus&&t.expectedStatus!=='passed')return 'ERROR';
 return results.length&&results.every(r=>r.status==='passed')?'PASS':results.some(r=>r.status==='skipped')?'SKIP':results.length?'FAIL':'NOT_RUN';
}
export function classify(error){
 const text=String(error?.message||error);const code=error?.code;
 if(code==='RUN_LOCKED')return {status:'BLOCKED',reasonCode:code};
 if(/AUTH_REQUIRED|AUTH_EXPIRED|CAPTCHA/.test(text))return {status:'BLOCKED',reasonCode:'AUTH_REQUIRED'};
 if(/POLICY_STOP/.test(text))return {status:'BLOCKED',reasonCode:'POLICY_STOP'};
 if(/UNTRUSTED_CANDIDATE/.test(text))return {status:'BLOCKED',reasonCode:'UNTRUSTED_CANDIDATE'};
 if(/FEATURE_UNAVAILABLE/.test(text))return {status:'BLOCKED',reasonCode:'FEATURE_UNAVAILABLE'};
 if(/OUTCOME_UNKNOWN/.test(text))return {status:'BLOCKED',reasonCode:'OUTCOME_UNKNOWN'};
 if(/SITE_CHANGED/.test(text))return {status:'BLOCKED',reasonCode:'SITE_CHANGED'};
 if(/ENVIRONMENT|PROFILE_SCOPE|browserType.launch|Executable doesn't exist|spawn|ENOSPC|EACCES/.test(text))return {status:'BLOCKED',reasonCode:'ENVIRONMENT'};
 return {status:'ERROR',reasonCode:'HARNESS_ERROR'};
}
export function gate(report,requiredIds=[],release=false){
 const reasons=[],ids=new Set();
 for(const name of ['preflight','source-check','node','known-gaps','browser-inventory','browser','package','package-check','mutation'])if(!report.stages?.some(s=>s.name===name&&s.status==='PASS'))reasons.push('MISSING_STAGE:'+name);
 for(const c of report.cases||[]){if(ids.has(c.id))reasons.push('DUPLICATE:'+c.id);ids.add(c.id);if((release||!['live-chatgpt','unintegrated-prototype'].includes(c.layer))&&c.status!=='PASS')reasons.push(c.status+':'+c.id);}
 for(const id of requiredIds)if(!ids.has(id))reasons.push('MISSING:'+id);
 for(const s of report.stages||[])if(s.name!=='prototype'&&s.status!=='PASS')reasons.push('STAGE:'+s.name);
 if(report.integrity!==true)reasons.push('EVIDENCE_MISMATCH');
 if(!report.cases?.length)reasons.push('EMPTY_REPORT');
 return {ok:reasons.length===0,reasons};
}
