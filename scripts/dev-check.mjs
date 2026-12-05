import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { selectTests } from './test-files.mjs';
import { identity } from './qa/contracts.mjs';

const rootURL = new URL('../', import.meta.url);
const root = fileURLToPath(rootURL);
const selectors = process.argv.slice(2);
if (selectors.includes('--help')) {
  console.log('Usage: npm run dev:check -- [core drafts tests/lifecycle.test.cjs ...]\nNo names: all Node tests. Development feedback only; not release acceptance.');
  process.exit(0);
}
const tests = selectTests(rootURL, selectors);
const outputRoot = path.join(root, 'artifacts/dev');
fs.mkdirSync(outputRoot, { recursive: true });
const directory = fs.mkdtempSync(path.join(outputRoot, 'run-'));
const temp = path.join(directory, 'temp');
fs.mkdirSync(temp);
const startedAt = new Date().toISOString();
const candidate = identity(root);
const report = { status: 'RUNNING', startedAt, scope: selectors.length ? 'selected-node-tests' : 'all-node-tests',
  releaseAcceptance: false, identity: candidate, tests, stages: [] };
const reportFile = path.join(directory, 'summary.json');
const save = () => fs.writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n');
save();
console.log(`Development check: ${tests.length} test files; logs: ${path.relative(root, directory)}`);
for (const [name, args] of [['check', ['scripts/check.mjs']], ['test', ['--test', '--test-reporter=tap', ...tests]]]) {
  const log = path.join(directory, `${name}.log`);
  const fd = fs.openSync(log, 'wx');
  const start = Date.now();
  let result;
  try {
    result = spawnSync(process.execPath, args, { cwd: root, stdio: ['ignore', fd, fd], windowsHide: true,
      env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp } });
  } finally { fs.closeSync(fd); }
  const passed = !result.error && result.status === 0;
  report.stages.push({ name, status: passed ? 'PASS' : 'FAIL', exitCode: result.status,
    signal: result.signal, error: result.error?.message, durationMs: Date.now() - start, log: path.relative(root, log) });
  save();
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name} (${((Date.now() - start) / 1000).toFixed(1)}s)`);
  if (!passed) {
    // Full diagnostics stay on disk; avoid feeding every passing case back to an agent.
    const lines = fs.readFileSync(log, 'utf8').split(/\r?\n/);
    const firstFailure = lines.findIndex(line => /^\s*not ok\b/.test(line));
    const excerpt = firstFailure < 0 ? lines.slice(-50) : lines.slice(firstFailure, firstFailure + 40);
    console.error(result.error?.message || excerpt.join('\n'));
    break;
  }
}
const after = identity(root);
report.inputsChanged = candidate.sourceHash !== after.sourceHash || candidate.testSuiteHash !== after.testSuiteHash;
report.status = report.inputsChanged ? 'INPUTS_CHANGED' : report.stages.length === 2 && report.stages.every(stage => stage.status === 'PASS') ? 'PASS' : 'FAIL';
report.completedAt = new Date().toISOString();
save();
console.log(`${report.status}: ${path.relative(root, reportFile)} (development only)`);
process.exitCode = report.status === 'PASS' ? 0 : 1;
