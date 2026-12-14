import {fileTree} from './qa/contracts.mjs';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const extension = join(root, 'extension');
const manifest = JSON.parse(readFileSync(join(extension, 'manifest.json'), 'utf8'));
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
  ['scripts/check-version.py'], { cwd: root, stdio: 'inherit' });
assert.equal(manifest.manifest_version, 3);
for (const entry of [manifest.background.service_worker, manifest.action.default_popup,
  manifest.options_ui.page, ...manifest.content_scripts.flatMap(script => script.js)]) {
  assert(statSync(join(extension, entry)).isFile(), `Missing manifest entry: ${entry}`);
}
const scripts = ['extension','scripts','tests'].flatMap(p=>fileTree(root,p)).filter(p=>/\.(js|mjs|cjs)$/.test(p));
for (const script of scripts) {
  const result = spawnSync(process.execPath, ['--check', script], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log(`PASS: manifest entries, version consistency, ${scripts.length} JavaScript syntax checks`);
