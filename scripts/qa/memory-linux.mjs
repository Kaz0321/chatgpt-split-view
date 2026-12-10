import fs from 'node:fs';
import path from 'node:path';
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';

const intervalMs = 2000;
const read = file => fs.readFileSync(file, 'utf8');
const metrics = ['rssBytes', 'pssBytes', 'ussBytes'];
const vanished = error => ['ENOENT', 'ESRCH'].includes(error.code);

export function parseStat(stat) {
  const fields = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/);
  if (!/^\d+$/.test(fields[1]) || !/^\d+$/.test(fields[19])) throw Error('Incomplete process stat');
  return {parent: Number(fields[1]), started: Number(fields[19]), state: fields[0]};
}

export function parseRollup(rollup) {
  const values = {};
  for (const match of rollup.matchAll(/^(Rss|Pss|Private_Clean|Private_Dirty):\s+(\d+) kB$/gm)) {
    values[match[1]] = Number(match[2]) * 1024;
  }
  if (Object.keys(values).length !== 4) throw Error('Incomplete smaps_rollup');
  return {rssBytes: values.Rss, pssBytes: values.Pss, ussBytes: values.Private_Clean + values.Private_Dirty};
}

export function selectProcesses(table, rootPid, known, samplerPid) {
  const selected = new Map();
  for (const [pid, proc] of table) {
    if (pid !== samplerPid && (pid === rootPid || known.get(pid) === proc.started)) selected.set(pid, proc);
  }
  const children = new Map();
  for (const [pid, proc] of table) {
    if (pid === samplerPid) continue;
    if (!children.has(proc.parent)) children.set(proc.parent, []);
    children.get(proc.parent).push(pid);
  }
  // Map iteration includes descendants appended while walking the tree.
  for (const [pid, parent] of selected) {
    for (const child of children.get(pid) || []) {
      const proc = table.get(child);
      if (!selected.has(child) && proc.started >= parent.started) selected.set(child, proc);
    }
  }
  return selected;
}

function collect(rootPid, rootStarted, known, markerFile) {
  const table = new Map();
  for (const name of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try {
      table.set(Number(name), parseStat(read('/proc/' + name + '/stat')));
    } catch (error) {
      if (!vanished(error) && !['EACCES', 'EPERM'].includes(error.code)) throw error;
    }
  }
  if (table.get(rootPid)?.started !== rootStarted) throw Error('QA root exited or changed identity');
  const selected = selectProcesses(table, rootPid, known, process.pid);
  known.clear();
  const processes = [];
  const missing = [];
  for (const [pid, proc] of selected) {
    known.set(pid, proc.started);
    const base = '/proc/' + pid;
    if (proc.state === 'Z' || proc.state === 'X') continue;
    try {
      if (parseStat(read(base + '/stat')).started !== proc.started) throw Error('PID reused');
      const exe = path.basename(fs.readlinkSync(base + '/exe'));
      const browser = /^(chrome|chromium|chrome-headless-shell)$/.test(exe);
      const type = browser ? read(base + '/cmdline').match(/(?:^|[\0 ])--type=([a-z0-9-]+)(?=[\0 ]|$)/)?.[1] : null;
      const kind = browser ? type || 'browser' : 'test-runner';
      const counters = parseRollup(read(base + '/smaps_rollup'));
      if (parseStat(read(base + '/stat')).started !== proc.started) throw Error('PID reused');
      processes.push({pid, startTicks: proc.started, browser, kind, ...counters});
    } catch (error) {
      missing.push({pid, startTicks: proc.started, reason: error.code || error.message});
    }
  }
  let marker = null;
  try {
    marker = JSON.parse(read(markerFile));
  } catch (error) {
    if (!vanished(error) && !(error instanceof SyntaxError)) throw error;
  }
  return {marker, processes, missing};
}

export function summarize(samples, durationMs, error) {
  let completeSamples = 0;
  let browserSamples = 0;
  let missingProcessCount = 0;
  let completeBrowserStageSamples = 0;
  let browserStageSamples = 0;
  const groups = new Map();
  const times = samples.map(sample => sample.elapsedMs);
  const maxSampleGapMs = Math.max(...times.map((time, idx) => time - (times[idx - 1] || 0)), durationMs - (times.at(-1) ?? 0));
  for (const sample of samples) {
    missingProcessCount += sample.missing.length;
    const browserStage = sample.marker?.stage === 'browser';
    if (browserStage) browserStageSamples++;
    const key = [sample.marker?.stage || 'startup', sample.marker?.testId || ''].join('/');
    if (!groups.has(key)) groups.set(key, {completeSamples: 0, partialSamples: 0, maximaBytes: null});
    const group = groups.get(key);
    if (sample.missing.length || !sample.processes.length) {
      group.partialSamples++;
      continue;
    }
    completeSamples++;
    group.completeSamples++;
    const unique = [...new Map(sample.processes.map(proc => [proc.pid, proc])).values()];
    const browsers = unique.filter(proc => proc.browser);
    if (browsers.length) {
      browserSamples++;
      if (browserStage) completeBrowserStageSamples++;
    }
    group.maximaBytes ??= {all: {}, browser: null};
    for (const [label, rows] of [['all', unique], ['browser', browsers]]) {
      if (!rows.length) continue;
      group.maximaBytes[label] ??= {};
      for (const metric of metrics) {
        const sum = rows.reduce((total, row) => total + row[metric], 0);
        group.maximaBytes[label][metric] = Math.max(group.maximaBytes[label][metric] ?? 0, sum);
      }
    }
  }
  const cadenceGap = maxSampleGapMs > 2 * intervalMs;
  return {
    status: error || !completeSamples || !browserSamples || (browserStageSamples && !completeBrowserStageSamples) || cadenceGap ? 'ERROR' : 'RECORDED',
    platform: 'linux', intervalMs, durationMs, sampleCount: samples.length, completeSamples,
    browserSamples, browserStageSamples, completeBrowserStageSamples, missingProcessCount, maxSampleGapMs, cadenceGap,
    metric: 'Linux smaps_rollup. RSS counts resident pages and can count shared pages repeatedly across PIDs. PSS apportions shared resident pages. USS is resident Private_Clean plus Private_Dirty. Windows committed private bytes have different semantics. JS heap is recorded separately. Maxima use complete snapshots only and can miss short peaks.',
    groups: Object.fromEntries(groups), errors: error ? [error] : [],
  };
}

export function startLinuxMemory(dir, marker) {
  const started = performance.now();
  const output = path.join(dir, 'memory-processes.jsonl');
  const child = fork(fileURLToPath(import.meta.url), [String(process.pid), output, marker], {
    execArgv: [],
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  let error = '';
  child.stderr.on('data', data => { error += data; });
  const exited = new Promise(resolve => {
    child.once('error', cause => resolve(cause.message));
    child.once('close', (code, signal) => resolve(code === 0 ? '' : 'Sampler exit: ' + (signal || code)));
  });
  return {marker, async finish() {
    const durationMs = Math.round(performance.now() - started);
    if (child.connected) child.send('stop', cause => { if (cause) error += cause.message; });
    let timeout;
    const failure = await Promise.race([exited, new Promise(resolve => {
      timeout = setTimeout(() => {
        child.kill();
        resolve('Sampler stop timeout');
      }, 10000);
    })]);
    clearTimeout(timeout);
    let samples = [];
    try {
      samples = read(output).trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    } catch (cause) {
      error += cause.message;
    }
    const summary = summarize(samples, durationMs, [failure, error.trim()].filter(Boolean).join('\n'));
    fs.writeFileSync(path.join(dir, 'memory-summary.json'), JSON.stringify(summary, null, 2) + '\n');
    return summary;
  }};
}

function runSampler(rootPid, output, markerFile) {
  const started = performance.now();
  const rootStarted = parseStat(read('/proc/' + rootPid + '/stat')).started;
  const known = new Map();
  const sample = () => {
    const at = new Date().toISOString();
    const elapsedMs = Math.round(performance.now() - started);
    fs.appendFileSync(output, JSON.stringify({at, elapsedMs, ...collect(rootPid, rootStarted, known, markerFile)}) + '\n');
  };
  sample();
  const timer = setInterval(sample, intervalMs);
  const stop = () => {
    clearInterval(timer);
    // Samples use synchronous writes, so all collected data are on disk.
    process.exit(0);
  };
  process.on('message', message => { if (message === 'stop') stop(); });
  process.once('disconnect', stop);
}

if (process.send && process.argv[1] === fileURLToPath(import.meta.url)) {
  runSampler(Number(process.argv[2]), process.argv[3], process.argv[4]);
}
