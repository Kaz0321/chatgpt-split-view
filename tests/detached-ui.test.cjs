const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');

const detached=fs.readFileSync(require.resolve('../extension/detached.js'),'utf8');
const workspace=fs.readFileSync(require.resolve('../extension/workspace.js'),'utf8');

test('detached integration is an inline logo control, not a fixed overlay or source reopen action',()=>{
  assert.match(detached,/host\.id='cgww-integrate'/);
  assert.match(detached,/The control belongs with the ChatGPT mark/);
  assert.match(detached,/\[data-testid="chatgpt-logo"\]/);
  assert.match(detached,/タブに統合/);
  assert.match(detached,/background:#e8f2ff/);
  assert.doesNotMatch(detached,/buttons\[1\]\.onclick/);
  assert.doesNotMatch(detached,/action\('reopen'\)/);
});

test('detaching removes the split column after the native window is created',()=>{
  assert.match(workspace,/await window\.CGWWDetached\.request\(\{action:'detach',workspaceId,url:p\.url,title:p\.title\}\);\s*\/\/ The native window[\s\S]*?if\(state\.panes\.includes\(p\)\)closePane\(p\);/);
  assert.doesNotMatch(workspace,/if\(state\.panes\.includes\(p\)\)setPaneFolded\(p,true\);/);
});
