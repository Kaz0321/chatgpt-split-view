import {browserStatus} from './contracts.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
// Compare independent site-action oracles, not extension state or click completion.
export function compareNativeUI(cases){
 const groups=new Map();
 for(const c of cases){const match=/^NATIVE-(BASE|OFF|ON)-(.+)$/.exec(c.id);if(!match)continue;
  const [,mode,operation]=match,row=groups.get(operation)||{operation,BASE:'NOT_RUN',OFF:'NOT_RUN',ON:'NOT_RUN'};
  row[mode]=c.status;groups.set(operation,row);
 }
 const operations=[...groups.values()].sort((a,b)=>a.operation.localeCompare(b.operation));
 for(const row of operations)row.verdict=row.BASE!=='PASS'?'BASELINE_UNVERIFIED':row.OFF==='FAIL'||row.ON==='FAIL'?'EXTENSION_REGRESSION':row.OFF==='PASS'&&row.ON==='PASS'?'PASS':'INCOMPLETE';
 return {scope:'Synthetic native UI contracts; not live ChatGPT acceptance. OFF means extension installed with split disabled.',operations,
  counts:Object.fromEntries(['PASS','EXTENSION_REGRESSION','BASELINE_UNVERIFIED','INCOMPLETE'].map(status=>[status,operations.filter(r=>r.verdict===status).length])),
  exclusions:['Live DOM and backend compatibility','Authentication, billing and account changes','Voice, camera and actual upload processing','Streaming, stop/regenerate, network failures and server-side send acknowledgement','All responsive layouts, locales and accessibility combinations']};
}

export function nativeUIMarkdown(comparison,runId){return [
 '# Native UI comparison',`Run: ${runId}`,comparison.scope,'',
 '| Operation | No extension | Split OFF | Split ON | Result |','| --- | --- | --- | --- | --- |',
 ...comparison.operations.map(r=>`| ${r.operation} | ${r.BASE} | ${r.OFF} | ${r.ON} | ${r.verdict} |`),
 '','Not covered:',...comparison.exclusions.map(s=>`- ${s}`),'',
 ].join('\n');}

// Standalone diagnostics may be split into bounded runs. Newer reports supersede
// only the same case ID; missing cases must not silently become successful.
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [destination,...inputs]=process.argv.slice(2);
 if(!destination||!inputs.length)throw Error('Usage: native-ui-comparison.mjs OUTPUT_DIR REPORT.json [REPORT.json ...]');
 const reports=inputs.map(file=>{const bytes=fs.readFileSync(file);return {file,hash:crypto.createHash('sha256').update(bytes).digest('hex'),report:JSON.parse(bytes)};}).sort((a,b)=>Date.parse(a.report.stats.startTime)-Date.parse(b.report.stats.startTime));
 const cases=new Map();
 function visit(suite){for(const spec of suite.specs||[])for(const t of spec.tests||[]){const result=t.results.at(-1);cases.set(spec.title.split(' ')[0],{id:spec.title.split(' ')[0],status:browserStatus(t),attempts:t.results});}for(const s of suite.suites||[])visit(s);}
 for(const input of reports){if(input.report.errors?.length)throw Error('Runner errors in '+input.file);visit(input.report);}
 const comparison=compareNativeUI([...cases.values()]);
 const runId=new Date().toISOString();
 comparison.runId=runId;
 comparison.evidence=reports.map(r=>({report:path.relative(process.cwd(),r.file).replaceAll('\\','/'),sha256:r.hash,startedAt:r.report.stats.startTime}));
 comparison.browserCounts=Object.fromEntries(['PASS','FAIL','FLAKY','NOT_RUN','SKIP'].map(status=>[status,[...cases.values()].filter(c=>c.status===status).length]));
 comparison.browserFailures=[...cases.values()].filter(c=>c.status==='FAIL').map(c=>c.id).sort();
 fs.mkdirSync(destination,{recursive:true});
 fs.writeFileSync(path.join(destination,'native-ui-comparison.json'),JSON.stringify(comparison,null,2)+'\n');
 fs.writeFileSync(path.join(destination,'native-ui-comparison.md'),nativeUIMarkdown(comparison,runId));
 console.log(JSON.stringify({operations:comparison.operations.length,counts:comparison.counts,browserCounts:comparison.browserCounts}));
}
