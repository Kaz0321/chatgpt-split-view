const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const root = path.resolve(__dirname, '..');

test('test selection defaults to all, accepts exact paths, and deduplicates', async () => {
  const { selectTests } = await import('../scripts/test-files.mjs');
  const url = pathToFileURL(root + path.sep);
  assert.ok(selectTests(url).includes('tests/dev-tools.test.cjs'));
  assert.deepEqual(selectTests(url, ['core', 'tests/core.test.cjs', 'tests\\drafts.test.cjs']),
    ['tests/core.test.cjs', 'tests/drafts.test.cjs']);
  for (const invalid of ['co', '../core', '--unknown', 'missing']) {
    assert.throws(() => selectTests(url, [invalid]), /Unknown test/);
  }
});

test('both test entry points reject an unknown selection with a failing exit status', () => {
  for (const script of ['scripts/test.mjs', 'scripts/dev-check.mjs']) {
    const result = spawnSync(process.execPath, [script, 'no-such-test'], { cwd: root, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unknown test/);
  }
});

test('development runner preserves raw failures and detects inputs changed during a run', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-dev-tools-'));
  try {
    fs.mkdirSync(path.join(fixture, 'scripts/qa'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'tests'));
    for (const file of ['scripts/dev-check.mjs', 'scripts/test-files.mjs', 'scripts/qa/contracts.mjs']) {
      fs.copyFileSync(path.join(root, file), path.join(fixture, file));
    }
    fs.writeFileSync(path.join(fixture, 'scripts/check.mjs'), '');
    const testFile = path.join(fixture, 'tests/example.test.cjs');
    for (const [source, expected] of [
      ["require('node:test')('fails deliberately', () => { throw Error('failure-marker'); });", 'FAIL'],
      ["require('node:test')('passes', () => {});", 'PASS'],
      ["require('node:fs').appendFileSync(__filename, '\\n// changed'); require('node:test')('passes', () => {});", 'INPUTS_CHANGED'],
    ]) {
      fs.writeFileSync(testFile, source);
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const result = spawnSync(process.execPath, ['scripts/dev-check.mjs'], { cwd: fixture, encoding: 'utf8', env });
      assert.equal(result.status, expected === 'PASS' ? 0 : 1, `${expected}: ${result.stdout}\n${result.stderr}`);
      const match = result.stdout.match(/(?:PASS|FAIL|INPUTS_CHANGED): (.+summary\.json) \(development only\)/);
      assert.ok(match, result.stdout);
      const summary = JSON.parse(fs.readFileSync(path.join(fixture, match[1]), 'utf8'));
      assert.equal(summary.status, expected);
      assert.equal(summary.releaseAcceptance, false);
      if (expected === 'FAIL') {
        assert.match(fs.readFileSync(path.join(fixture, summary.stages[1].log), 'utf8'), /failure-marker/);
      }
    }
  } finally { fs.rmSync(fixture, { recursive: true, force: true }); }
});
