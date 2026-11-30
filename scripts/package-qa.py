"""Package the reproducible QA source, never browser profiles or user evidence."""
from pathlib import Path
import hashlib, json, zipfile, subprocess
ROOT=Path(__file__).resolve().parents[1]
files={}
for folder in ('extension','tests','scripts','docs','.github'):
    for p in (ROOT/folder).rglob('*'):
        if p.is_file() and not p.is_symlink() and '__pycache__' not in p.parts and p.suffix not in ('.pyc','.zip','.log'):
            files[p.relative_to(ROOT).as_posix()]=p
for name in ('package.json','package-lock.json','playwright.config.mjs','README.md','LICENSE','SECURITY.md','.gitignore'):
    files[name]=ROOT/name
latest=json.loads((ROOT/'artifacts/qa/latest.json').read_text(encoding='utf-8'))
evidence=ROOT/Path(latest['report'])
report=json.loads(evidence.read_text(encoding='utf-8'))
assert report['runId']==latest['runId']
source_hash=hashlib.sha256()
for p in sorted((ROOT/'extension').iterdir()):
    if p.is_file():
        source_hash.update((p.name+'\0').encode());source_hash.update(p.read_bytes())
assert report['sourceHash']==source_hash.hexdigest(), 'Run QA again for the changed extension source'
# Only the explicitly sanitized evidence exporter feeds public packages.
subprocess.run(['node','scripts/qa/export-public.mjs'],cwd=ROOT,check=True)
public_names = (
    'latest-report.json', 'latest-report.md', 'evidence/report.json',
    'evidence/known-gaps.json', 'evidence/memory-summary.json', 'evidence/memory-js.jsonl',
)
public_members = {'artifacts/qa/public/' + name for name in public_names}
for name in public_names:
    p=ROOT/'artifacts/qa/public'/name
    if p.is_file(): files[p.relative_to(ROOT).as_posix()]=p

target=ROOT/'dist'/'chatgpt-split-view-qa.zip';target.parent.mkdir(exist_ok=True)
bundle=ROOT/'dist'/'qa-baseline.bundle'
subprocess.run(['git','bundle','create',str(bundle),'refs/remotes/origin/main'],cwd=ROOT,check=True)
files['qa-baseline.bundle']=bundle
with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED) as z:
    for name,p in sorted(files.items()):
        info=zipfile.ZipInfo(name,date_time=(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
        z.writestr(info,p.read_bytes())
    z.writestr('QA-PACKAGE.txt','QA environment source only. In a fresh extracted folder: git init; git fetch ./qa-baseline.bundle refs/remotes/origin/main; npm ci. The bundled upstream history supplies the immutable v1.0.19 negative control; do not reset/checkout over the extracted candidate files. See tests/docs/qa-runbook.md and artifacts/qa/public/latest-report.json. Known-gap failures or unexecuted live acceptance block product release. No personal profiles, account data, screenshots, HAR or heap snapshots included.\n')
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    assert all(not any(part in ('profiles','profile','node_modules') for part in Path(n).parts)
               and ('artifacts' not in Path(n).parts or n in public_members) for n in z.namelist())
receipt={'file':target.name,'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'files':len(files)+1,'bytes':target.stat().st_size,'kind':'qa-source-not-product-release','runId':report['runId'],'sourceHash':report['sourceHash'],'releaseReady':report['releaseReady']}
(target.with_suffix('.sha256.json')).write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8');print(json.dumps(receipt))
