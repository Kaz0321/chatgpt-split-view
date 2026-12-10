import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
import {prepareEnvironment,checkEnvironment} from './live-environment.mjs';import {identity,sha256,fileTree,classify} from './contracts.mjs';import {obligations,validateLiveEvidence} from './live-contract.mjs';
import {selectLiveCases,refuseUnresolvedLive,lockLiveAccount,checkLiveScope} from './live-safety.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));const argument=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1];};
if(process.argv.length===3&&process.argv[2]==='--prepare')console.log(JSON.stringify(prepareEnvironment(root),null,2));
else if(process.argv.length===3&&process.argv[2]==='--plan')console.log(JSON.stringify({mode:'NO_BROWSER',cases:Object.entries(obligations).map(([id,checks])=>({id,implementation:'tests/live/recipes.mjs',checks,execution:'NOT_RUN'}))},null,2));
else{
 const runId=new Date().toISOString().replace(/[:.]/g,'-'),directory=path.join(root,'artifacts/live/runs',runId);fs.mkdirSync(directory,{recursive:true,mode:0o700});const current=path.join(root,'artifacts/live/current.json');
 const run={schemaVersion:2,runId,...identity(root),packageHash:null,chromeVersion:null,testedAt:new Date().toISOString(),operator:'reviewed automated live runner',cases:Object.keys(obligations).map(id=>({id,status:'NOT_RUN',observations:[],artifacts:[]})),releaseReady:false};
 let unlock,config,completed=false;const activeSessions=[];const write=status=>{fs.writeFileSync(path.join(directory,'live.json'),JSON.stringify(run,null,2));fs.writeFileSync(current,JSON.stringify({runId,status,report:path.relative(root,path.join(directory,'live.json')),releaseReady:false},null,2));};write('RUNNING');
 try{
  const order=selectLiveCases(process.argv.slice(2),obligations);
  const configFile=argument('--config');if(!configFile)throw Error('ENVIRONMENT: --config from qa:live --prepare is required');const configBytes=fs.readFileSync(configFile);config=JSON.parse(configBytes);fs.writeFileSync(path.join(directory,'environment-start.private.json'),configBytes);run.environmentHash=sha256(configBytes);checkEnvironment(root,config);
  refuseUnresolvedLive(config);
  for(const id of order){
   const profiles=id==='LIVE-NATIVE'?(process.argv.includes('--chrome-compat')?['chrome-base','chrome-compat']:['base','candidate']):
    id==='LIVE-UPGRADE'||id==='LIVE-OLD-GROUP'?['upgrade']:['candidate'];
   for(const name of profiles)checkLiveScope(config,config.profiles[name],id);
  }
  if(!config.fixtures)checkLiveScope(config,config.profiles.base,'SEED');
  unlock=lockLiveAccount(config.qaAccountHash,{runId,environmentId:config.environmentId});
  const packageCheck=spawnSync(process.env.PYTHON||'python',['scripts/package.py','--check'],{cwd:root,encoding:'utf8',windowsHide:true});if(packageCheck.status!==0)throw Error('ENVIRONMENT: package must match candidate before LIVE');
  const packageFile=path.join(root,'dist',`chatgpt-split-view-v${JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'))).version}-candidate.zip`);run.packageHash=sha256(fs.readFileSync(packageFile));
  // Authenticated modules are imported only after scope/trust/access checks.
  const {LiveSession}=await import('../../tests/live/session.mjs');const {seedFixtures}=await import('../../tests/live/seed.mjs');const {recipes}=await import('../../tests/live/recipes.mjs');
  unlock.begin();
  if(!config.fixtures){const seeding=new LiveSession({config,run,caseRecord:{id:'SEED'},directory:path.join(directory,'SEED'),profileName:'base',mode:'BASE'});activeSessions.push(seeding);try{await seeding.start();await seedFixtures(seeding,path.resolve(configFile));}finally{await seeding.close();}}
  const fixtureBytes=Buffer.from(JSON.stringify(config.fixtures,null,2));fs.writeFileSync(path.join(directory,'fixtures.private.json'),fixtureBytes);run.fixturesHash=sha256(fixtureBytes);
  for(const id of order){const c=run.cases.find(c=>c.id===id),caseDir=path.join(directory,id);fs.mkdirSync(caseDir,{recursive:true});c.startedAt=new Date().toISOString();c.profileIds={};const sessions=[];
   const fact=(check,actual,details={})=>{if(!obligations[id].includes(check)||c.observations.some(o=>o.check===check))throw Error('HARNESS_ERROR: unknown/duplicate obligation '+check);const observation={check,expected:true,actual,passed:actual===true,at:new Date().toISOString(),details};c.observations.push(observation);if(actual!==true)throw Object.assign(Error('Native assertion failed: '+id+':'+check),{code:'PRODUCT_ASSERTION'});};
   const open=async options=>{if(process.argv.includes('--chrome-compat'))options={...options,profileName:options.mode==='BASE'?'chrome-base':'chrome-compat'};const s=new LiveSession({config,run,caseRecord:c,directory:caseDir,...options});sessions.push(s);activeSessions.push(s);if(!options.deferStart){await s.start(config.fixtures.chats.normal.url);await s.resetForCase();}c.profileIds[s.mode]=s.profile.profileId;if(s.mode!=='BASE'){c.profileId=s.profile.profileId;c.extensionId=s.extensionId;}return s;};
   config.lastRun={runId,caseId:id,status:'INCOMPLETE'};config.resumeResolution=null;fs.writeFileSync(configFile,JSON.stringify(config,null,2));
   try{
    await recipes[id]({open,config,fixtures:config.fixtures,fact,marker:'SV QA '+runId+' '+id});
    const missing=obligations[id].filter(check=>!c.observations.some(o=>o.check===check&&o.passed));if(missing.length)throw Error('HARNESS_ERROR: unobserved obligations '+missing.join(','));c.status='PASS';
   }catch(error){const classified=classify(error);const result=classified.status==='BLOCKED'?classified:error.code==='PRODUCT_ASSERTION'||error.matcherResult?{status:'FAIL',reasonCode:'PRODUCT_ASSERTION'}:classified;if(result.status==='ERROR')result.status='BLOCKED';Object.assign(c,result);c.result=error.message;fs.writeFileSync(path.join(caseDir,'error.txt'),error.stack||String(error));}
   finally{
    for(const s of sessions){if(s.extensionId){c.extensionId=s.extensionId;c.profileId=s.profile.profileId;}try{await s.close();}catch(error){c.status='BLOCKED';c.reasonCode='EVIDENCE_ERROR';c.result='Evidence/cleanup: '+error.message;}}
    c.endedAt=new Date().toISOString();const observationsFile=path.join(caseDir,'observations.json');fs.writeFileSync(observationsFile,JSON.stringify(c.observations,null,2));
    for(const rel of fileTree(caseDir,'.').filter(f=>f.endsWith('receipt.json'))){const file=path.join(caseDir,rel),receipt=JSON.parse(fs.readFileSync(file));receipt.artifacts.push({file:path.relative(path.dirname(file),observationsFile),sha256:sha256(fs.readFileSync(observationsFile))});fs.writeFileSync(file,JSON.stringify(receipt,null,2));}
    c.artifacts=fileTree(caseDir,'.').map(file=>({file:path.relative(directory,path.join(caseDir,file)),sha256:sha256(fs.readFileSync(path.join(caseDir,file)))}));write('RUNNING');
   }
   if(c.status!=='PASS')break;
   config.lastRun.status='PASS';fs.writeFileSync(configFile,JSON.stringify(config,null,2));
  }
  run.testedAt=new Date().toISOString();const after=identity(root);if(after.sourceHash!==run.sourceHash||after.testSuiteHash!==run.testSuiteHash)throw Error('EVIDENCE_MISMATCH: source or suite changed during live run');validateLiveEvidence(run,run,directory);write('COMPLETE');run.executionScope={caseIds:order,channel:process.argv.includes('--chrome-compat')?'chrome':'chromium'};write('COMPLETE');completed=run.cases.filter(c=>order.includes(c.id)).every(c=>c.status==='PASS');process.exitCode=completed?0:1;
 }catch(error){run.setup={...classify(error),message:error.message};for(const c of run.cases.filter(c=>c.status==='NOT_RUN'))Object.assign(c,run.setup);run.testedAt=new Date().toISOString();write('BLOCKED');fs.writeFileSync(path.join(directory,'setup-error.private.txt'),error.stack||String(error),{mode:0o600});console.error(run.setup.reasonCode);process.exitCode=2;}
 finally{if(unlock&&activeSessions.every(s=>s.safeToUnlock())){if(completed)unlock.complete();unlock();}}
 // This public summary deliberately excludes private traces, URLs and text.
 const summary={runId,sourceHash:run.sourceHash,testSuiteHash:run.testSuiteHash,packageHash:run.packageHash,cases:run.cases.map(({id,status,reasonCode})=>({id,status,reasonCode})),releaseReady:false};fs.writeFileSync(path.join(directory,'public-results.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify({directory,...summary}));
}
