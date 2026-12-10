import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {identity,fileTree,sha256} from './contracts.mjs';
export const baselineCommit='75e1a50c442d21d292dc46501f8ad2b3148ddef7';
export function prepareEnvironment(root){
 const id=new Date().toISOString().replace(/[:.]/g,'-');const directory=path.join(root,'artifacts/live/environments',id);fs.mkdirSync(directory,{recursive:true,mode:0o700});
 const candidate=identity(root);const profiles={};
 for(const name of ['base','candidate','upgrade','chrome-base','chrome-compat']){const dir=path.join(directory,name);fs.mkdirSync(path.join(dir,'profile'),{recursive:true});profiles[name]={directory:path.join(dir,'profile'),profileId:sha256(path.join(dir,'profile')),extension:path.join(dir,'extension'),kind:name==='base'||name==='chrome-base'?'BASE':'EXTENSION',channel:name.startsWith('chrome-')?'chrome':'chromium'};if(profiles[name].kind!=='BASE')fs.cpSync(path.join(root,'extension'),profiles[name].extension,{recursive:true});}
 const baseline=path.join(directory,'baseline');fs.mkdirSync(baseline);
 const tree=spawnSync('git',['ls-tree','-r','--name-only',baselineCommit,'--','extension'],{cwd:root,encoding:'utf8',windowsHide:true});if(tree.status!==0)throw Error('Baseline commit unavailable');
 for(const file of tree.stdout.trim().split('\n').filter(Boolean)){const r=spawnSync('git',['show',baselineCommit+':'+file],{cwd:root,windowsHide:true});if(r.status!==0)throw Error('Cannot freeze baseline');const target=path.join(baseline,file.slice(10));fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,r.stdout);}
 const config={schemaVersion:1,environmentId:id,root:directory,createdAt:new Date().toISOString(),dedicatedQAAccountConfirmed:false,qaAccountHash:null,syntheticPrefix:'SV QA '+id,profiles,candidate,baseline:{commit:baselineCommit,directory:baseline,files:Object.fromEntries(fileTree(baseline,'.').map(p=>[p,sha256(fs.readFileSync(path.join(baseline,p)))]))},access:{state:'POLICY_STOP',reason:'Existing Windows URL-confidence safety stop is unresolved. This environment must not be used as an alternate route.',reference:'tests/docs/qa-runbook.md',resolution:null},trust:{sourceHash:null,testSuiteHash:null,reviewer:null},fixtures:null};
 fs.writeFileSync(path.join(directory,'environment.json'),JSON.stringify(config,null,2));return {directory,config:path.join(directory,'environment.json'),status:'PREPARED_NO_BROWSER_STARTED'};
}
export function checkEnvironment(root,config,{authenticate=false}={}){
 const allowed=fs.realpathSync(path.join(root,'artifacts/live/environments'))+path.sep;
 if(!path.resolve(config.root).startsWith(allowed)||!fs.realpathSync(config.root).startsWith(allowed))throw Error('PROFILE_SCOPE: environment must be project-owned');
 if(config.access?.state!=='CLEAR'||!config.access.resolution?.reference||!config.access.resolution?.confirmedAt)throw Error('POLICY_STOP: documented safety stop must be resolved through its official control path before any live browser launch');
 if(!config.dedicatedQAAccountConfirmed||! /^[a-f0-9]{64}$/.test(config.qaAccountHash||''))throw Error('AUTH_REQUIRED: confirm dedicated QA account before login');
 const actual=identity(root);if(config.trust?.sourceHash!==actual.sourceHash||config.trust?.testSuiteHash!==actual.testSuiteHash||!config.trust.reviewer)throw Error('UNTRUSTED_CANDIDATE: reviewer-approved exact source and suite are required before authenticated execution');
 if(config.baseline.commit!==baselineCommit||!fs.realpathSync(config.baseline.directory).startsWith(config.root+path.sep))throw Error('UNTRUSTED_CANDIDATE: baseline source scope');
 const baselinePaths=spawnSync('git',['ls-tree','-r','--name-only',baselineCommit,'--','extension'],{cwd:root,encoding:'utf8',windowsHide:true});if(baselinePaths.status!==0)throw Error('UNTRUSTED_CANDIDATE: baseline git object unavailable');
 const baselineFiles=baselinePaths.stdout.trim().split('\n').filter(Boolean);
 if(fileTree(config.baseline.directory,'.').length!==baselineFiles.length)throw Error('UNTRUSTED_CANDIDATE: baseline file set changed');
 for(const file of baselineFiles){const original=spawnSync('git',['show',baselineCommit+':'+file],{cwd:root,windowsHide:true});const relative=file.slice(10);if(original.status!==0||sha256(original.stdout)!==config.baseline.files[relative]||sha256(fs.readFileSync(path.join(config.baseline.directory,relative)))!==sha256(original.stdout))throw Error('UNTRUSTED_CANDIDATE: baseline bytes changed');}
 for(const p of Object.values(config.profiles)){
  if(!path.resolve(p.directory).startsWith(config.root+path.sep)||!fs.realpathSync(p.directory).startsWith(config.root+path.sep)||p.profileId!==sha256(p.directory))throw Error('PROFILE_SCOPE');
  if(p.kind!=='BASE'&&(!fs.realpathSync(p.extension).startsWith(config.root+path.sep)||fileTree(p.extension,'.').length!==Object.keys(actual.files).filter(f=>f.startsWith('extension/')).length))throw Error('UNTRUSTED_CANDIDATE: installed file set/scope');
  if(!authenticate&&p.kind!=='BASE')for(const [file,hash] of Object.entries(actual.files).filter(([f])=>f.startsWith('extension/'))){if(sha256(fs.readFileSync(path.join(p.extension,file.slice(10))))!==hash)throw Error('INSTALLED_CANDIDATE_MISMATCH');}
 }
 return actual;
}
