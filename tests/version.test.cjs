const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync, execFileSync} = require('node:child_process');
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-version-'));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  for (const dir of ['scripts','extension','docs']) fs.mkdirSync(path.join(cwd,dir));
  for (const file of ['check-version.py','package.py']) {
    fs.copyFileSync(path.join(__dirname,'../scripts',file), path.join(cwd,'scripts',file));
  }
  const git = (...args) => execFileSync('git', ['-c','user.name=Fixture','-c','user.email=test@example.invalid',
    '-c','commit.gpgSign=false','-c','tag.gpgSign=false', ...args], {cwd, stdio:'pipe'});
  const write = (file,value) => fs.writeFileSync(path.join(cwd,file),
    typeof value === 'string' ? value : JSON.stringify(value));
  const set = version => {
    const name = 'ChatGPT Split View — 通常版', display = version+' 通常版 (main)';
    write('extension/manifest.json',{version,version_name:display,name,action:{default_title:name}});
    write('package.json',{version});
    write('package-lock.json',{version,packages:{'':{version}}});
    write('README.md','**'+display+'**');
    write('docs/usage.md','**拡張内のバージョン表示: '+display+'**');
    write('docs/changelog.md','## '+version+' — 通常版');
  };
  function check(error, args=[], script='check-version.py') {
    const r = spawnSync(python, ['scripts/'+script,...args], {cwd,encoding:'utf8'});
    assert.equal(r.status, error ? 1 : 0, r.stderr);
    if (error) assert.match(r.stderr,error);
  }
  set('1.0.9');
  git('init','-b','main');
  git('add','.');
  git('commit','-m','fixture');
  return {git,write,set,check};
}

test('release checks catch stale version metadata even when all files agree', t => {
  const {git,set,check} = fixture(t);
  git('tag','v1.0.10');
  check(/older than v1.0.10/);
  check(/older than v1.0.10/, [], 'package.py');
  set('1.0.10');
  check();
  git('add','.');
  git('commit','-m','repair');
  check(/already exists/,['--tag','v1.0.10']);
  check(/expected tag/,['--tag','v1.0.11']);
});

test('version guards distinguish branch series, changed code, tag names and dirty files', t => {
  const {git,write,check} = fixture(t);
  check(null,['--tag','v1.0.9']);
  git('switch','-c','feat/pane-memory-diagnostics');
  check(/belongs to main/);
  git('switch','main');
  write('extension/new.js','// extra code');
  check(/commit changes/,['--tag','v1.0.9']);
  git('tag','v1.0.9');
  check(/bump the version/);
  git('add','extension/new.js');
  check(/bump the version/);
});

test('version checks cover both lockfile fields, visible labels and changelog', t => {
  const {set,write,check} = fixture(t);
  for (const [file,bad] of [
    ['package-lock.json',{version:'1.0.8',packages:{'':{version:'1.0.9'}}}],
    ['package-lock.json',{version:'1.0.9',packages:{'':{version:'1.0.8'}}}],
    ['package.json',{version:'1.0.8'}],
    ['extension/manifest.json',{version:'1.0.9',version_name:'1.0.9 メモリ診断版'}],
    ['docs/changelog.md','## 1.0.8\n## 1.0.9'],
    ['README.md','**1.0.9 メモリ診断版**'],
    ['docs/usage.md','**拡張内のバージョン表示: 1.0.8**'],
  ]) {
    set('1.0.9');
    write(file,bad);
    check(/Version check failed/);
  }
});
