import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>{try{return execFileSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim();}catch{return null;}};
const ancestor=(commit,ref)=>{const status=spawnSync('git',['merge-base','--is-ancestor',commit,ref],{cwd:root,windowsHide:true}).status;return status===0?true:status===1?false:null;};
export function auditHistory(report,dir) {
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'tests/qa/history-requirements.json'),'utf8'));
  // v1.0.6–13 were published as a source snapshot, not as ancestor commits.
  // Prove code/test equivalence instead of mistaking absent ancestry for lost work.
  const snapshotProof={sourceTip:git('rev-parse','388dfb9'),publication:git('rev-parse','269385e'),paths:['extension','tests','scripts','package.json']};
  snapshotProof.differences=git('diff','--name-only','388dfb9','269385e','--',...snapshotProof.paths);
  snapshotProof.equivalent=snapshotProof.differences==='';
  snapshotProof.publicationInHead=ancestor('269385e','HEAD');
  const items=catalog.items.map(item=>{
    const commits=item.commits.map(id=>({sha:git('rev-parse',id),subject:git('show','-s','--format=%s',id),inHead:ancestor(id,'HEAD'),inMain:ancestor(id,'refs/remotes/origin/main'),
      includedViaSnapshot:snapshotProof.equivalent&&snapshotProof.publicationInHead&&ancestor(id,'388dfb9')===true}));
    const cases=report.cases.filter(c=>item.nodeFiles.includes(c.file)||item.browserPrefixes.some(p=>c.id.startsWith(p)));
    const counts={};for(const c of cases)counts[c.status]=(counts[c.status]||0)+1;
    return {...item,commits,inclusion:commits.some(c=>c.inHead===null)?'HISTORY_UNAVAILABLE':commits.every(c=>c.inHead)?'HISTORY_IN_HEAD':commits.every(c=>c.inHead||c.includedViaSnapshot)?'INCLUDED_VIA_SNAPSHOT':'NOT_INTEGRATED',
      browserCaseIds:cases.filter(c=>c.layer==='chromium-local-mv3').map(c=>c.id),counts,
      acceptance:'NOT_ESTABLISHED_BY_ANCESTRY',caseIds:cases.map(c=>c.id)};
  });
  const audit={schemaVersion:1,runId:report.runId,testSuiteHash:report.testSuiteHash,
    scope:catalog.scope,main:git('rev-parse','refs/remotes/origin/main'),head:git('rev-parse','HEAD'),snapshotProof,items,
    dotsNamedBranch:{ref:'origin/feat/dots-tabs',sha:git('rev-parse','refs/remotes/origin/feat/dots-tabs'),note:'Branch name is not evidence of Dots code; feature-pages implementation is on another branch.'}};
  const text=JSON.stringify(audit,null,2)+'\n';fs.writeFileSync(path.join(dir,'history-audit.json'),text);const publicDir=path.join(root,'artifacts/qa/public');fs.mkdirSync(publicDir,{recursive:true});fs.writeFileSync(path.join(publicDir,'history-audit.json'),text);
  return audit;
}
