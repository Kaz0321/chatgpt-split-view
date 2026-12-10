const assert = require('node:assert/strict');
const {test} = require('node:test');
const collector = import('../scripts/qa/memory-linux.mjs');

test('Linux memory counters distinguish RSS, PSS and private resident bytes', async () => {
  const {parseStat, parseRollup} = await collector;
  assert.deepEqual(parseStat('42 (strange ) name) S 17 ' + '0 '.repeat(17) + '1234 0'), {
    state: 'S', parent: 17, started: 1234,
  });
  assert.deepEqual(parseRollup('Rss: 100 kB\nPss: 70 kB\nPrivate_Clean: 20 kB\nPrivate_Dirty: 30 kB\n'), {
    rssBytes: 102400, pssBytes: 71680, ussBytes: 51200,
  });
  assert.throws(() => parseRollup('Rss: 100 kB\n'), /Incomplete/);
});

test('Linux memory tracking retains reparented identities and rejects reused PIDs', async () => {
  const {selectProcesses} = await collector;
  const table = new Map([
    [10, {parent: 1, started: 10}],
    [11, {parent: 10, started: 11}],
    [12, {parent: 11, started: 12}],
    [13, {parent: 1, started: 13}],
    [14, {parent: 1, started: 99}],
    [15, {parent: 10, started: 15}],
    [16, {parent: 15, started: 16}],
    [17, {parent: 10, started: 1}],
  ]);
  const selected = selectProcesses(table, 10, new Map([[13, 13], [14, 14], [15, 15]]), 15);
  assert.deepEqual([...selected.keys()].sort(), [10, 11, 12, 13]);
});

test('Linux memory summaries deduplicate and exclude incomplete samples from maxima', async () => {
  const {summarize} = await collector;
  const proc = (pid, browser, rssBytes) => ({pid, browser, rssBytes, pssBytes: rssBytes / 2, ussBytes: rssBytes / 4});
  const marker = {stage: 'browser', testId: 'A'};
  const samples = [
    {elapsedMs: 0, marker, missing: [], processes: [proc(1, false, 400), proc(2, true, 800), proc(2, true, 800)]},
    {elapsedMs: 2000, marker, missing: [{pid: 3}], processes: [proc(2, true, 8000)]},
  ];
  const result = summarize(samples, 2200);
  assert.equal(result.status, 'RECORDED');
  assert.equal(result.missingProcessCount, 1);
  assert.deepEqual(result.groups['browser/A'].maximaBytes, {
    all: {rssBytes: 1200, pssBytes: 600, ussBytes: 300},
    browser: {rssBytes: 800, pssBytes: 400, ussBytes: 200},
  });
  const negativeCheckOnly = samples.slice(0, 1).map(sample => ({
    ...sample, marker: {stage: 'qa-negative-checks'},
  }));
  assert.equal(summarize(negativeCheckOnly, 2200).status, 'ERROR');
  assert.equal(summarize(samples, 7000).status, 'ERROR');
  assert.equal(summarize(samples.slice(1), 2200).status, 'ERROR');
  assert.equal(summarize(samples.map(sample => ({...sample, processes: [proc(1, false, 400)]})), 2200).status, 'ERROR');
});

test('Linux sampler shuts down promptly and keeps its recorded samples', async () => {
  if (process.platform !== 'linux') return;
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const {setTimeout} = require('node:timers/promises');
  const {startLinuxMemory} = await collector;
  const parent = path.resolve(__dirname, '../artifacts');
  await fs.mkdir(parent, {recursive: true});
  const dir = await fs.mkdtemp(path.join(parent, 'linux-memory-test-'));
  try {
    const sampler = startLinuxMemory(dir, path.join(dir, 'marker.json'));
    const output = path.join(dir, 'memory-processes.jsonl');
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await fs.readFile(output, 'utf8').then(text => text.endsWith('\n'), () => false)) break;
      await setTimeout(20);
    }
    const result = await sampler.finish();
    assert.equal(result.sampleCount >= 1, true);
    assert.deepEqual(result.errors, []);
  } finally {
    await fs.rm(dir, {recursive: true, force: true});
  }
});

test('Linux sampler force-stops and reaps an unresponsive owned child', async () => {
  if (process.platform !== 'linux') return;
  const {execFile} = require('node:child_process');
  const {promisify} = require('node:util');
  const {pathToFileURL} = require('node:url');
  const path = require('node:path');
  const url = pathToFileURL(path.resolve(__dirname, '../scripts/qa/memory-linux.mjs')).href;
  await promisify(execFile)(process.execPath, ['--input-type=module', '-e', String.raw`
    import assert from 'node:assert/strict';
    import cp from 'node:child_process';
    import fs from 'node:fs/promises';
    import path from 'node:path';
    import {syncBuiltinESMExports} from 'node:module';
    import {setTimeout as delay} from 'node:timers/promises';
    let child;
    const fork = cp.fork;
    cp.fork = (...args) => (child = fork(...args));
    syncBuiltinESMExports();
    const {startLinuxMemory} = await import(${JSON.stringify(url)});
    const artifacts = path.resolve('artifacts');
    await fs.mkdir(artifacts, {recursive: true});
    const dir = await fs.mkdtemp(path.join(artifacts, 'linux-memory-timeout-'));
    try {
      const sampler = startLinuxMemory(dir, path.join(dir, 'marker.json'));
      const output = path.join(dir, 'memory-processes.jsonl');
      const closed = new Promise(resolve => child.once('close', resolve));
      try {
        let ready = false;
        for (let attempt = 0; attempt < 100 && !ready; attempt++) {
          ready = await fs.readFile(output, 'utf8').then(text => text.endsWith('\n'), () => false);
          if (!ready) await delay(20);
        }
        assert.ok(ready, 'sampler started');
        assert.ok(child.kill('SIGSTOP'));
        const report = await sampler.finish();
        assert.equal(report.status, 'ERROR');
        assert.ok(report.errors.some(error => error.includes('Sampler stop timeout')));
        assert.equal(child.signalCode, 'SIGKILL');
        assert.throws(() => process.kill(child.pid, 0), {code: 'ESRCH'});
      } finally {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        await closed;
      }
    } finally {
      await fs.rm(dir, {recursive: true, force: true});
    }
  `], {cwd: path.resolve(__dirname, '..'), timeout: 20000});
});
