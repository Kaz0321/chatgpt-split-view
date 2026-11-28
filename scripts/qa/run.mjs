import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {startMemory} from './memory.mjs';
import {exportPublic} from './export-public.mjs';
import {auditHistory} from './audit-history.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const id=new Date().toISOString().replace(/[:.]/g,'-');const dir=path.join(root,'artifacts','qa',id);fs.mkdirSync(dir,{recursive:true});const temp=path.join(dir,'temp');fs.mkdirSync(temp);
const requirements=JSON.parse(fs.readFileSync(path.join(root,'qa/requirements.json'),'utf8'));
const hash=crypto.createHash('sha256');for(const n of fs.readdirSync(path.join(root,'extension')).sort()){const p=path.join(root,'extension',n);if(fs.statSync(p).isFile()){hash.update(n+'\0');hash.update(fs.readFileSync(p));}}
const sourceHash=hash.digest('hex'),cases=[],stages=[];
const suiteHash=crypto.createHash('sha256');
function hashSuite(relative){const full=path.join(root,relative);if(fs.statSync(full).isDirectory()){for(const n of fs.readdirSync(full).sort())hashSuite(path.posix.join(relative,n));}else{suiteHash.update(relative+'\0');suiteHash.update(fs.readFileSync(full));}}
for(const relative of ['tests','scripts/qa','qa/requirements.json','qa/history-requirements.json'])hashSuite(relative);
const testSuiteHash=suiteHash.digest('hex');
const memoryCollector=startMemory(root,dir);
const env={...process.env,TEMP:temp,TMP:temp,TMPDIR:temp,SV_QA_MEMORY_MARKER:memoryCollector.marker,SV_QA_JS_MEMORY:path.join(dir,'memory-js.jsonl'),SV_QA_BROWSER_REPORT:path.join(dir,'browser.json'),SV_QA_BROWSER_OUTPUT:path.join(dir,'browser-output')};
function stage(name,exe,args){const start=Date.now();fs.writeFileSync(memoryCollector.marker,JSON.stringify({stage:name}));const r=spawnSync(exe,args,{cwd:root,env,encoding:'utf8',timeout:600000,maxBuffer:32*1024*1024,windowsHide:true});fs.writeFileSync(path.join(dir,name+'.log'),(r.stdout||'')+(r.stderr||'')+(r.error?'\n'+r.error.stack:''));const s={name,status:r.status===0?'PASS':r.error?'ERROR':'FAIL',exitCode:r.status,startedAt:new Date(start).toISOString(),durationMs:Date.now()-start};stages.push(s);console.log(JSON.stringify(s));return r;}
function add(id,name,status,layer,evidence,details={}){cases.push({id,name,status,layer,evidence,...details});}
const check=stage('source-check',process.execPath,['scripts/check.mjs']);add('BUILD-CHECK','Manifest, syntax and version consistency',check.status===0?'PASS':'FAIL','static','source-check.log');
const files=fs.readdirSync(path.join(root,'tests')).filter(n=>n.endsWith('.test.cjs')).sort();
const unit=stage('node',process.execPath,['--test','--test-reporter=./scripts/qa/node-reporter.mjs',...files.map(n=>'tests/'+n)]);
for(const line of (unit.stdout||'').split('\n')){if(!line.startsWith('{'))continue;try{const r=JSON.parse(line);if(r.type==='suite')continue;const file=path.basename(r.file||'unknown');const key=crypto.createHash('sha256').update(file+'\0'+r.name).digest('hex').slice(0,12);add('NODE-'+key,r.name,r.skip?'SKIP':r.todo?'TODO':r.event==='test:pass'?'PASS':'FAIL','node-synthetic','node.log',{file,line:r.line,error:r.error,requirements:requirements.requirements.filter(q=>q.nodeFiles.includes(file)).map(q=>q.id)});}catch{}}
if(!cases.some(c=>c.id.startsWith('NODE-')))add('NODE-RUNNER','Node reporter produced no cases','ERROR','node-synthetic','node.log');
const gaps=stage('known-gaps',process.execPath,['scripts/restart-known-gaps.cjs']);const start=(gaps.stdout||'').lastIndexOf('{\n  "gate":');
if(start>=0){try{const data=JSON.parse(gaps.stdout.slice(start));data.results.forEach((r,i)=>add('GAP-'+String(i+1).padStart(3,'0'),r.name,r.status==='PASS'?'PASS':'FAIL','node-synthetic','known-gaps.log',{reason:r.reason,requirements:['REQ-DRAFT']}));}catch{add('GAP-RUNNER','Invalid gap report','ERROR','node-synthetic','known-gaps.log');}}else add('GAP-RUNNER','No gap report','ERROR','node-synthetic','known-gaps.log');
stage('prototype',process.execPath,['--test','--test-reporter=./scripts/qa/node-reporter.mjs','tests/experiments/ambiguous-recovery.test.cjs']);
for(const line of fs.readFileSync(path.join(dir,'prototype.log'),'utf8').split('\n')){try{const r=JSON.parse(line);if(r.event)add('PROTOTYPE-'+crypto.createHash('sha256').update(r.name).digest('hex').slice(0,10),r.name,r.event==='test:pass'?'PASS':'FAIL','unintegrated-prototype','prototype.log');}catch{}}
const skipBrowser=process.argv.includes('--skip-browser');
function browserSpecs(report){return (report.suites||[]).flatMap(s=>[...(s.specs||[]),...browserSpecs(s)]);}
const inventoryResult=stage('browser-inventory',process.execPath,['node_modules/@playwright/test/cli.js','test','--list','--reporter=json']);
let browserInventory=[];
try{browserInventory=browserSpecs(JSON.parse(inventoryResult.stdout));if(!browserInventory.length)throw Error('Empty browser inventory');}
catch(e){add('BROWSER-INVENTORY','Browser discovery failed','ERROR','chromium-local-mv3','browser-inventory.log',{reason:e.message});}
if(!skipBrowser){stage('browser',process.execPath,['node_modules/@playwright/test/cli.js','test']);try{const report=JSON.parse(fs.readFileSync(path.join(dir,'browser.json'),'utf8'));function visit(s){for(const spec of s.specs||[])for(const t of spec.tests||[]){const r=t.results.at(-1);add(spec.title.split(' ')[0],spec.title,r?.status==='passed'?'PASS':r?.status==='skipped'?'SKIP':r?.status?'FAIL':'ERROR','chromium-local-mv3','browser.json',{error:r?.error,durationMs:r?.duration,requirements:requirements.requirements.filter(q=>(q.browserPrefixes||[q.browserPrefix]).some(prefix=>prefix&&spec.title.startsWith(prefix))).map(q=>q.id)});}for(const child of s.suites||[])visit(child);}visit(report);if(report.errors?.length)add('BROWSER-RUNNER','Browser configuration errors','ERROR','chromium-local-mv3','browser.json',{errors:report.errors});}catch(e){add('BROWSER-RUNNER','Browser report unavailable','ERROR','chromium-local-mv3','browser.log',{reason:e.message});}}
for(const spec of browserInventory){const caseId=spec.title.split(' ')[0];if(!cases.some(c=>c.id===caseId))add(caseId,spec.title,'NOT_RUN','chromium-local-mv3',null,{reason:skipBrowser?'Explicit --skip-browser':'Discovered but no executed browser result',requirements:requirements.requirements.filter(q=>(q.browserPrefixes||[q.browserPrefix]).some(prefix=>prefix&&spec.title.startsWith(prefix))).map(q=>q.id)});}
let live=null;const liveArg=process.argv.indexOf('--live-file');
if(liveArg>=0){try{live=JSON.parse(fs.readFileSync(path.resolve(process.argv[liveArg+1]),'utf8'));if(live.sourceHash!==sourceHash||live.extensionVersion!==JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'))).version||!live.chromeVersion||!live.testedAt||!live.operator||!Array.isArray(live.cases))throw Error('Live evidence must match exact source/version and identify Chrome version, date and operator');const ids=new Set();for(const c of live.cases){if(ids.has(c.id)||!requirements.liveCases.some(q=>q.id===c.id)||!['PASS','FAIL','BLOCKED','NOT_RUN'].includes(c.status)||typeof c.result!=='string'||!c.result.trim())throw Error('Invalid or duplicate live result');ids.add(c.id);}fs.writeFileSync(path.join(dir,'live.json'),JSON.stringify(live,null,2));}catch(e){live=null;add('LIVE-EVIDENCE','Live evidence validation','ERROR','live-chatgpt',null,{reason:e.message});}}
for(const q of requirements.liveCases){const c=live?.cases.find(c=>c.id===q.id);add(q.id,q.steps,c?.status||'NOT_RUN','live-chatgpt',c?'live.json':null,{reason:c?.result||'Requires final live acceptance of this exact source. Earlier login/setup is not an acceptance result.'});}
stage('package',process.env.PYTHON||'python',['scripts/package.py']);stage('package-check',process.env.PYTHON||'python',['scripts/package.py','--check']);
const memory=await memoryCollector.finish();
if(process.platform==='win32')add('MEM-INSTRUMENTATION','Read-only test-process memory samples were recorded',memory.status==='RECORDED'?'PASS':'ERROR','windows-process-counters','memory-summary.json');
const counts={};for(const c of cases)counts[c.status]=(counts[c.status]||0)+1;
const releaseReady=stages.every(s=>s.status==='PASS')&&cases.every(c=>c.status==='PASS');
const report={schemaVersion:1,runId:id,sourceHash,extensionVersion:JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'))).version,operator:'Codex / test engineer',scope:'Synthetic automated regression; live acceptance remains separate',releaseReady,counts,memory,stages,cases,requirements:requirements.requirements.map(q=>({...q,caseIds:cases.filter(c=>c.requirements?.includes(q.id)||q.liveIds.includes(c.id)).map(c=>c.id)}))};
report.testSuiteHash=testSuiteHash;
auditHistory(report,dir);
fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
const md=['# Split View test status',`Run: ${id}`,`Source SHA256: ${sourceHash}`,`Product release: ${releaseReady?'READY':'BLOCKED'}`,`Counts: ${JSON.stringify(counts)}`,'','| ID | Layer | Status | Test |','| --- | --- | --- | --- |',...cases.map(c=>`| ${c.id} | ${c.layer} | ${c.status} | ${c.name.replaceAll('|','/').replaceAll('\n',' ')} |`)];fs.writeFileSync(path.join(dir,'report.md'),md.join('\n')+'\n');
fs.writeFileSync(path.join(root,'artifacts','qa','latest.json'),JSON.stringify({runId:id,report:path.relative(root,path.join(dir,'report.json')),sourceHash,releaseReady},null,2));console.log(JSON.stringify({report:path.join(dir,'report.json'),counts,releaseReady}));
// Keep a shareable synthetic status snapshot; raw per-run evidence stays immutable.
exportPublic(dir);
// qa:run completes the report even when acceptance is blocked. qa:gate fails closed.
if(process.argv.includes('--gate')&&!releaseReady)process.exitCode=1;
else if(process.argv.includes('--automated-gate')&&(stages.some(s=>s.status!=='PASS')||cases.some(c=>c.layer!=='live-chatgpt'&&c.status!=='PASS')))process.exitCode=1;
else if(stages.some(s=>s.status==='ERROR'))process.exitCode=1;
