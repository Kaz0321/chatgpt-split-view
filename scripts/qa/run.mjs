import {validateLiveEvidence} from './live-contract.mjs';
import {validateBrowserEvidence} from './evidence-check.mjs';
import os from 'node:os';
import {identity,acquireLock,browserStatus,gate,sha256,classify} from './contracts.mjs';
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {startMemory} from './memory.mjs';
import {exportPublic} from './export-public.mjs';
import {auditHistory} from './audit-history.mjs';
import {compareNativeUI,nativeUIMarkdown} from './native-ui-comparison.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const id=new Date().toISOString().replace(/[:.]/g,'-');const dir=path.join(root,'artifacts','qa',id);fs.mkdirSync(dir,{recursive:true});const temp=path.join(dir,'temp');fs.mkdirSync(temp);
const currentFile=path.join(root,'artifacts/qa/current.json');
const writeCurrent=value=>fs.writeFileSync(currentFile,JSON.stringify({runId:id,...value},null,2)+'\n');
let unlock;
fs.writeFileSync(path.join(dir,'attempt.json'),JSON.stringify({runId:id,status:'STARTED',startedAt:new Date().toISOString()},null,2));
let memoryCollector,env,candidateIdentity,requirements;
const cases=[],stages=[];
try {
unlock=acquireLock(path.join(root,'artifacts/qa/.run-lock'),{runId:id});
writeCurrent({status:'RUNNING',releaseReady:false});
requirements=JSON.parse(fs.readFileSync(path.join(root,'tests/qa/requirements.json'),'utf8'));
candidateIdentity=identity(root);
const {sourceHash,testSuiteHash}=candidateIdentity;
fs.writeFileSync(path.join(dir,'identity.json'),JSON.stringify(candidateIdentity,null,2));
const candidateDirectory=path.join(dir,'candidate/extension');fs.cpSync(path.join(root,'extension'),candidateDirectory,{recursive:true,errorOnExist:true});
memoryCollector=startMemory(root,dir);
env={...process.env,TEMP:temp,TMP:temp,TMPDIR:temp,SV_QA_RUN_DIR:dir,SV_QA_EXTENSION_DIR:candidateDirectory,SV_QA_MEMORY_MARKER:memoryCollector.marker,SV_QA_JS_MEMORY:path.join(dir,'memory-js.jsonl'),SV_QA_BROWSER_REPORT:path.join(dir,'browser.json'),SV_QA_BROWSER_OUTPUT:path.join(dir,'browser-output')};
function stage(name,exe,args){const start=Date.now();fs.writeFileSync(memoryCollector.marker,JSON.stringify({stage:name}));const r=spawnSync(exe,args,{cwd:root,env,encoding:'utf8',timeout:name==="browser"?1800000:600000,maxBuffer:32*1024*1024,windowsHide:true});fs.writeFileSync(path.join(dir,name+'.log'),(r.stdout||'')+(r.stderr||'')+(r.error?'\n'+r.error.stack:''));const s={name,status:r.status===0?'PASS':r.error?'ERROR':'FAIL',exitCode:r.status,startedAt:new Date(start).toISOString(),durationMs:Date.now()-start};stages.push(s);console.log(JSON.stringify(s));return r;}
const aliases=JSON.parse(fs.readFileSync(path.join(root,'tests/qa/case-aliases.json'),'utf8')).aliases;
function add(id,name,status,layer,evidence,details={}){id=aliases[id]||id;cases.push({id,name,status,layer,evidence,...details});}
const preflight=stage('preflight',process.execPath,['scripts/qa/preflight.mjs']);if(preflight.status!==0)throw Object.assign(Error('Preflight failed; product cases were not run'),{code:'PREFLIGHT_BLOCKED'});
const negative=stage('qa-negative-checks',process.execPath,['scripts/qa/negative-checks.mjs']);add('QA-NEGATIVE','First-failure retention and real failed-attempt evidence',negative.status===0?'PASS':'FAIL','static','qa-negative-checks.log');
const check=stage('source-check',process.execPath,['scripts/check.mjs']);add('BUILD-CHECK','Manifest, syntax and version consistency',check.status===0?'PASS':'FAIL','static','source-check.log');
const files=fs.readdirSync(path.join(root,'tests')).filter(n=>n.endsWith('.test.cjs')).sort();
const unit=stage('node',process.execPath,['--test','--test-reporter=./scripts/qa/node-reporter.mjs',...files.map(n=>'tests/'+n)]);
// Preserve established case IDs after renaming the old version-named test file.
for(const line of (unit.stdout||'').split('\n')){if(!line.startsWith('{'))continue;try{const r=JSON.parse(line);if(r.type==='suite')continue;const file=path.basename(r.file||'unknown');const identityFile=file==='workspace-actions.test.cjs'?'v05.test.cjs':file;const key=crypto.createHash('sha256').update(identityFile+'\0'+r.name).digest('hex').slice(0,12);add('NODE-'+key,r.name,r.skip?'SKIP':r.todo?'TODO':r.event==='test:pass'?'PASS':'FAIL','node-synthetic','node.log',{file,line:r.line,error:r.error,requirements:requirements.requirements.filter(q=>q.nodeFiles.includes(file)).map(q=>q.id)});}catch{}}
if(!cases.some(c=>c.id.startsWith('NODE-')))add('NODE-RUNNER','Node reporter produced no cases','ERROR','node-synthetic','node.log');
const gaps=stage('known-gaps',process.execPath,['scripts/restart-known-gaps.cjs']);const start=(gaps.stdout||'').lastIndexOf('{\n  "gate":');
if(start>=0){try{const data=JSON.parse(gaps.stdout.slice(start));data.results.forEach((r,i)=>add('GAP-'+String(i+1).padStart(3,'0'),r.name,r.status==='PASS'?'PASS':'FAIL','node-synthetic','known-gaps.log',{reason:r.reason,requirements:['REQ-DRAFT']}));}catch{add('GAP-RUNNER','Invalid gap report','ERROR','node-synthetic','known-gaps.log');}}else add('GAP-RUNNER','No gap report','ERROR','node-synthetic','known-gaps.log');
const skipBrowser=process.argv.includes('--skip-browser');
function browserSpecs(report){return (report.suites||[]).flatMap(s=>[...(s.specs||[]),...browserSpecs(s)]);}
const inventoryResult=stage('browser-inventory',process.execPath,['node_modules/@playwright/test/cli.js','test','--list','--reporter=json']);
let browserInventory=[];
try{browserInventory=browserSpecs(JSON.parse(inventoryResult.stdout));if(!browserInventory.length)throw Error('Empty browser inventory');}
catch(e){add('BROWSER-INVENTORY','Browser discovery failed','ERROR','chromium-local-mv3','browser-inventory.log',{reason:e.message});}
if(!skipBrowser){stage('browser',process.execPath,['node_modules/@playwright/test/cli.js','test']);try{const report=JSON.parse(fs.readFileSync(path.join(dir,'browser.json'),'utf8'));function visit(s){for(const spec of s.specs||[])for(const t of spec.tests||[]){const r=t.results.at(-1);add(spec.title.split(' ')[0],spec.title,browserStatus(t),'chromium-local-mv3','browser.json',{error:t.results.find(x=>x.error)?.error,attempts:t.results,startedAt:t.results[0]?.startTime,endedAt:r?.startTime?new Date(Date.parse(r.startTime)+(r.duration||0)).toISOString():null,durationMs:r?.duration,requirements:requirements.requirements.filter(q=>(q.browserPrefixes||[q.browserPrefix]).some(prefix=>prefix&&spec.title.startsWith(prefix))).map(q=>q.id)});}for(const child of s.suites||[])visit(child);}visit(report);if(report.errors?.length)add('BROWSER-RUNNER','Browser configuration errors','ERROR','chromium-local-mv3','browser.json',{errors:report.errors});}catch(e){add('BROWSER-RUNNER','Browser report unavailable','ERROR','chromium-local-mv3','browser.log',{reason:e.message});}}
for(const spec of browserInventory){const caseId=spec.title.split(' ')[0];if(!cases.some(c=>c.id===caseId))add(caseId,spec.title,'NOT_RUN','chromium-local-mv3',null,{reason:skipBrowser?'Explicit --skip-browser':'Discovered but no executed browser result',requirements:requirements.requirements.filter(q=>(q.browserPrefixes||[q.browserPrefix]).some(prefix=>prefix&&spec.title.startsWith(prefix))).map(q=>q.id)});}
stage('package',process.env.PYTHON||'python',['scripts/package.py']);stage('package-check',process.env.PYTHON||'python',['scripts/package.py','--check']);
const livePackagePath=path.join(root,'dist',`chatgpt-split-view-v${JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'))).version}-candidate.zip`);
let live=null;const liveArg=process.argv.indexOf('--live-file');
if(liveArg>=0){try{live=JSON.parse(fs.readFileSync(path.resolve(process.argv[liveArg+1]),'utf8'));validateLiveEvidence(live,{sourceHash,testSuiteHash,packageHash:fs.existsSync(livePackagePath)?sha256(fs.readFileSync(livePackagePath)):null},path.dirname(path.resolve(process.argv[liveArg+1])));fs.writeFileSync(path.join(dir,'live.json'),JSON.stringify(live,null,2));}catch(e){live=null;add('LIVE-EVIDENCE','Live evidence validation','ERROR','live-chatgpt',null,{reason:e.message});}}
for(const q of requirements.liveCases){const c=live?.cases.find(c=>c.id===q.id);add(q.id,q.steps,c?.status||'NOT_RUN','live-chatgpt',c?'live.json':null,{reason:c?.result||'Requires final live acceptance of this exact source. Earlier login/setup is not an acceptance result.'});}

const evidence=validateBrowserEvidence(dir,{cases,identity:candidateIdentity});add('BROWSER-EVIDENCE','Per-context trace, screenshot, runtime identity and artifact integrity',evidence.ok?'PASS':'ERROR','static','browser-output',{reason:evidence.failures.join('; ')});
const mutation=stage('mutation',process.execPath,['scripts/qa/mutation.mjs']);add('MUTATION-GATE','Owner, deduplication and failed-save mutations detected by assertions',mutation.status===0?'PASS':'FAIL','node-synthetic','mutation.log');
const memory=await memoryCollector.finish();memoryCollector=null;
if(process.platform==='win32')add('MEM-INSTRUMENTATION','Read-only test-process memory samples were recorded',memory.status==='RECORDED'?'PASS':'ERROR','windows-process-counters','memory-summary.json');
if(process.platform==='linux')add('MEM-INSTRUMENTATION-LINUX','Read-only Linux test-process memory samples were recorded',memory.status==='RECORDED'?'PASS':'ERROR','linux-process-counters','memory-summary.json');
const counts={};for(const c of cases)counts[c.status]=(counts[c.status]||0)+1;
const finalIdentity=identity(root);const integrity=finalIdentity.sourceHash===sourceHash&&finalIdentity.testSuiteHash===testSuiteHash;
const requiredIds=JSON.parse(fs.readFileSync(path.join(root,'tests/qa/required-cases.json'),'utf8')).ids;
const evaluation={stages,cases,integrity};const automated=gate(evaluation,requiredIds),release=gate(evaluation,[...requiredIds,...requirements.liveCases.map(c=>c.id)],true);
const releaseReady=release.ok;
const report={schemaVersion:1,runId:id,sourceHash,extensionVersion:JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'))).version,operator:'Codex / test engineer',scope:'Synthetic automated regression; live acceptance remains separate',releaseReady,counts,memory,stages,cases,requirements:requirements.requirements.map(q=>({...q,caseIds:cases.filter(c=>c.requirements?.includes(q.id)||q.liveIds.includes(c.id)).map(c=>c.id)}))};
report.testSuiteHash=testSuiteHash;report.integrity=integrity;report.automated=automated;report.identity={...candidateIdentity,os:os.platform(),osVersion:os.release(),node:process.version};
const packagePath=path.join(root,'dist',`chatgpt-split-view-v${report.extensionVersion}-candidate.zip`);report.packageHash=fs.existsSync(packagePath)?sha256(fs.readFileSync(packagePath)):null;
if(report.packageHash)fs.copyFileSync(packagePath,path.join(dir,'candidate.zip'));
report.nativeUI=compareNativeUI(cases);
Object.assign(report.nativeUI,{runId:id,sourceHash,testSuiteHash});
fs.writeFileSync(path.join(dir,'native-ui-comparison.json'),JSON.stringify(report.nativeUI,null,2)+'\n');
fs.writeFileSync(path.join(dir,'native-ui-comparison.md'),nativeUIMarkdown(report.nativeUI,id));
auditHistory(report,dir);
fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
const md=['# Split View test status',`Run: ${id}`,`Source SHA256: ${sourceHash}`,`Product release: ${releaseReady?'READY':'BLOCKED'}`,`Counts: ${JSON.stringify(counts)}`,'','| ID | Layer | Status | Test |','| --- | --- | --- | --- |',...cases.map(c=>`| ${c.id} | ${c.layer} | ${c.status} | ${c.name.replaceAll('|','/').replaceAll('\n',' ')} |`)];fs.writeFileSync(path.join(dir,'report.md'),md.join('\n')+'\n');
fs.writeFileSync(path.join(root,'artifacts','qa','latest.json'),JSON.stringify({runId:id,report:path.relative(root,path.join(dir,'report.json')),sourceHash,releaseReady},null,2));console.log(JSON.stringify({report:path.join(dir,'report.json'),counts,releaseReady}));
// Keep a shareable synthetic status snapshot; raw per-run evidence stays immutable.
exportPublic(dir);
// Report completion is never confused with successful automated assertions.
writeCurrent({status:'COMPLETE',report:path.relative(root,path.join(dir,'report.json')),sourceHash,testSuiteHash,automatedReady:automated.ok,releaseReady});
process.exitCode=(process.argv.includes('--gate')?releaseReady:automated.ok)?0:1;
} catch(error) {
 const reason=error.code==='PREFLIGHT_BLOCKED'?{status:'BLOCKED',reasonCode:'ENVIRONMENT'}:classify(error);
 const blockedCases=[...cases,{id:'QA-SETUP',layer:'environment',...reason}];const counts={};for(const c of blockedCases)counts[c.status]=(counts[c.status]||0)+1;
 const report={schemaVersion:1,runId:id,sourceHash:candidateIdentity?.sourceHash||null,testSuiteHash:candidateIdentity?.testSuiteHash||null,releaseReady:false,stages,cases:blockedCases,counts,reasonCode:reason.reasonCode};
 fs.writeFileSync(path.join(dir,'setup-error.log'),error.stack||String(error));fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 fs.writeFileSync(path.join(dir,'report.md'),`# QA blocked\nRun: ${id}\nReason: ${reason.reasonCode}\nProduct tests are incomplete.\n`);
 if(unlock){fs.mkdirSync(path.join(root,'artifacts/qa/public'),{recursive:true});fs.copyFileSync(path.join(dir,'report.json'),path.join(root,'artifacts/qa/public/latest-report.json'));fs.copyFileSync(path.join(dir,'report.md'),path.join(root,'artifacts/qa/public/latest-report.md'));
 writeCurrent({status:'BLOCKED',reasonCode:reason.reasonCode,report:path.relative(root,path.join(dir,'report.json')),releaseReady:false});}
 fs.writeFileSync(path.join(dir,'attempt.json'),JSON.stringify({runId:id,status:'BLOCKED',reasonCode:reason.reasonCode,report:path.join(dir,'report.json')},null,2));
 console.error(error.message);process.exitCode=2;
} finally {try{await memoryCollector?.finish();}finally{unlock?.();}}
