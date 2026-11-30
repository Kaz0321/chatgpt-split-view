import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
export function exportPublic(dir) {
  const scrub=value=>{
    if(typeof value==='string') {
      for(const [from,to] of [[root.replace(/[\\/]$/,''),'<repo>'],[os.homedir(),'<user-home>']]) {
        value=value.split(from).join(to).split(from.replaceAll('\\','/')).join(to);
      }
      return value;
    }
    if(Array.isArray(value))return value.map(scrub);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>!['pid','rootPid','operator'].includes(k)).map(([k,v])=>[k,scrub(v)]));
    return value;
  };
  const report=scrub(JSON.parse(fs.readFileSync(path.join(dir,'report.json'),'utf8')));
  // Live operator notes are private free text, unlike synthetic fixture outcomes.
  report.cases=report.cases.map(c=>c.layer==='live-chatgpt'?{
    id:c.id,name:c.id,status:c.status,layer:c.layer,evidence:null,
    reason:'Live evidence and operator notes are retained privately.'
  }:c);
  report.evidencePolicy='Raw evidence filenames refer to private immutable run logs. Public reproduction details: artifacts/qa/public/evidence/known-gaps.json; numeric memory: artifacts/qa/public/evidence/memory-*.json*.';
  const out=path.join(root,'artifacts/qa/public','evidence');fs.mkdirSync(out,{recursive:true});
  const write=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(scrub(value),null,2)+'\n');
  write('report.json',report);
  fs.writeFileSync(path.join(root,'artifacts/qa/public','latest-report.json'),JSON.stringify(report,null,2)+'\n');
  const reportMarkdown=fs.readFileSync(path.join(dir,'report.md'),'utf8');
  fs.writeFileSync(path.join(root,'artifacts/qa/public','latest-report.md'),reportMarkdown);
  for(const name of ['native-ui-comparison.json','native-ui-comparison.md'])if(fs.existsSync(path.join(dir,name)))fs.copyFileSync(path.join(dir,name),path.join(root,'artifacts/qa/public',name));
  const gapLog=fs.readFileSync(path.join(dir,'known-gaps.log'),'utf8');
  const start=gapLog.lastIndexOf('{\n  "gate":');
  write('known-gaps.json',{
    runId:report.runId,sourceHash:report.sourceHash,
    scenarios:gapLog.split('\n').filter(l=>l.startsWith('{"scenario":')).map(l=>JSON.parse(l)),
    gate:JSON.parse(gapLog.slice(start))
  });
  for(const name of ['memory-summary.json'])if(fs.existsSync(path.join(dir,name)))write(name,JSON.parse(fs.readFileSync(path.join(dir,name),'utf8')));
  const js=path.join(dir,'memory-js.jsonl');
  if(fs.existsSync(js))fs.writeFileSync(path.join(out,'memory-js.jsonl'),fs.readFileSync(js,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.stringify(scrub(JSON.parse(l)))).join('\n')+'\n');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const latest=JSON.parse(fs.readFileSync(path.join(root,'artifacts/qa/latest.json'),'utf8'));
  exportPublic(path.dirname(path.join(root,latest.report)));
  console.log('Exported allowlisted synthetic evidence; private raw evidence unchanged.');
}
