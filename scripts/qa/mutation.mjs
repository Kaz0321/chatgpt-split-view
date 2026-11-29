import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));const out=path.join(root,'artifacts/mutation',new Date().toISOString().replace(/[:.]/g,'-'));fs.mkdirSync(out,{recursive:true});
const mutants=[
 {id:'owner',file:'persistence.js',from:'owner.token!==message.token||',to:'',tests:['persistence.test.cjs'],target:'reload token rejects writes'},
 {id:'dedup',file:'core.js',from:'!url || seen.has(paneKey(url))',to:'!url',tests:['core.test.cjs'],target:'import rejects foreign and unsupported versions'},
 {id:'save-failure',file:'persistence.js',from:'await storage.local.set({[PREFIX+owner.id]:saved});',to:'await storage.local.set({[PREFIX+owner.id]:saved}).catch(()=>{});',tests:['persistence.test.cjs'],target:'failed writes preserve'}
];
const results=[];
for(const mutation of mutants){
 const dir=path.join(out,mutation.id);fs.mkdirSync(dir);fs.cpSync(path.join(root,'extension'),path.join(dir,'extension'),{recursive:true});fs.cpSync(path.join(root,'tests'),path.join(dir,'tests'),{recursive:true});
 const run=()=>spawnSync(process.execPath,['--test','--test-reporter='+pathToFileURL(path.join(root,'scripts/qa/node-reporter.mjs')).href,...mutation.tests.map(n=>path.join(dir,'tests',n))],{cwd:dir,encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:8000000,env:{...process.env,TEMP:dir,TMP:dir,TMPDIR:dir}});
 const baseline=run();fs.writeFileSync(path.join(dir,'baseline.log'),baseline.stdout+baseline.stderr);
 if(baseline.status!==0){results.push({id:mutation.id,status:'BLOCKED',reason:'BASELINE_FAILED'});continue;}
 const file=path.join(dir,'extension',mutation.file),source=fs.readFileSync(file,'utf8');if(!source.includes(mutation.from))throw Error('Mutation anchor missing: '+mutation.id);fs.writeFileSync(file,source.replaceAll(mutation.from,mutation.to));
 const result=run();fs.writeFileSync(path.join(dir,'mutant.log'),result.stdout+result.stderr);
 const events=result.stdout.split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l));
 const detected=events.filter(e=>e.event==='test:fail'&&e.name.includes(mutation.target)&&/AssertionError|ERR_ASSERTION|Missing expected rejection/.test(JSON.stringify(e.error)));
 results.push({id:mutation.id,status:result.status!==0&&!result.error&&detected.length?'KILLED':'NOT_DETECTED',exitCode:result.status,assertions:detected.map(e=>e.name)});
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({scope:'Temporary source copies; only assertion failures in target tests count as kills',results},null,2));console.log(JSON.stringify({out,results}));process.exitCode=results.every(r=>r.status==='KILLED')?0:1;
