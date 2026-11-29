import {checkContract} from './contract-guard.mjs';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {fileURLToPath} from 'node:url';import {chromium} from '@playwright/test';
import {fixture} from '../../tests/browser/harness.mjs';
import {classify,fileTree} from './contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=process.env.SV_QA_RUN_DIR;if(!out)throw Error('SV_QA_RUN_DIR required');
try{
 checkContract(root,process.env.SV_QA_CONTRACT_BASE||spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim());
 for(const p of fileTree(root,'tests').filter(p=>/\.(cjs|mjs)$/.test(p))){if(/\btest\s*\.\s*(?:only|skip|fixme|fail)\s*\(/.test(fs.readFileSync(path.join(root,p),'utf8')))throw Error('FORBIDDEN_TEST_MODIFIER: '+p);}
 if(!fs.existsSync(process.env.SV_QA_CHROMIUM||chromium.executablePath()))throw Error("Executable doesn't exist: install pinned Playwright Chromium");
 const info={title:'PREFLIGHT browser and loaded extension',retry:0,outputPath:(...parts)=>path.join(out,'preflight',...parts)};
 const f=await fixture(info);try{
 const worker=await f.worker();console.log(JSON.stringify({status:'PASS',node:process.version,os:os.platform(),osVersion:os.release(),browser:f.context.browser()?.version(),extensionId:new URL(worker.url()).host,authentication:'NOT_APPLICABLE_LOCAL_FIXTURE',profile:'disposable-project-owned',windowMode:'normal'}));
 }finally{await f.close();}
}catch(e){console.log(JSON.stringify({...classify(e),message:e.message}));process.exitCode=2;}
