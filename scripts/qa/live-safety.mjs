import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {acquireLock, sha256} from './contracts.mjs';

export function selectLiveCases(args, obligations) {
  const seen = new Set();
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    if (seen.has(option) || !['--case', '--config', '--chrome-compat'].includes(option)) {
      throw Error('ENVIRONMENT: unknown or repeated LIVE option');
    }
    seen.add(option);
    if (option !== '--chrome-compat' && (!args[++index] || args[index].startsWith('--'))) {
      throw Error('ENVIRONMENT: missing LIVE option value');
    }
  }
  const positions = args.flatMap((arg, index) => arg === '--case' ? [index] : []);
  const selected = positions.length ? args[positions[0] + 1] : null;
  if (positions.length > 1 || (positions.length && !Object.hasOwn(obligations, selected))) {
    throw Error('ENVIRONMENT: --case must name one required case');
  }
  if (args.includes('--chrome-compat') && selected !== 'LIVE-NATIVE') {
    throw Error('ENVIRONMENT: Chrome compatibility currently runs --case LIVE-NATIVE separately');
  }
  return selected ? [selected] : ['LIVE-UNSENT', ...Object.keys(obligations).filter(id => id !== 'LIVE-UNSENT')];
}

export function refuseUnresolvedLive(config) {
  if (config.seedPending || config.lastRun?.status === 'INCOMPLETE') {
    throw Error('OUTCOME_UNKNOWN: preserve the old profile and inspect its last action without replay; a fresh isolated environment is required for another run');
  }
}

export function accountDigest(email) {
  return sha256(email.trim().toLowerCase());
}

export function lockLiveAccount(accountHash, details) {
  if (!/^[a-f0-9]{64}$/.test(accountHash || '')) throw Error('AUTH_REQUIRED: dedicated QA account hash required');
  const uid = process.getuid?.();
  const directory = path.join(uid === undefined ? os.tmpdir() : '/tmp', 'split-view-live-' + (uid ?? 'user'));
  try {
    fs.mkdirSync(directory, {mode: 0o700});
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || (uid !== undefined && (stat.uid !== uid || (stat.mode & 0o077)))) {
    throw Error('PROFILE_SCOPE: LIVE account lock directory must be owner-only');
  }
  const unlock = acquireLock(path.join(directory, accountHash + '.lock'), details);
  const pending = path.join(directory, accountHash + '.pending.json');
  try {
    if (fs.existsSync(pending)) throw Error('OUTCOME_UNKNOWN: previous account run requires observed reconciliation');
  } catch (error) {
    unlock();
    throw error;
  }
  unlock.begin = () => fs.writeFileSync(pending, JSON.stringify({
    ...details, startedAt: new Date().toISOString(),
  }) + '\n', {flag:'wx', mode:0o600, flush:true});
  unlock.complete = () => fs.unlinkSync(pending);
  return unlock;
}

export function matchesAmbiguousSend(request, {frame, target, marker}) {
  try {
    const endpoint = new URL(request.url());
    if (endpoint.href !== 'https://chatgpt.com/backend-api/conversation' ||
        request.method() !== 'POST' || request.frame() !== frame ||
        frame.url() !== target || !marker.startsWith('SV QA ')) return false;
    const expected = new URL(target).pathname.split('/').at(-1);
    const body = request.postDataJSON();
    const messages = body?.messages;
    return body?.conversation_id === expected && Array.isArray(messages) && messages.length === 1 &&
      messages[0]?.author?.role === 'user' && Array.isArray(messages[0]?.content?.parts) &&
      messages[0].content.parts.length === 1 && messages[0].content.parts[0] === marker;
  } catch {
    return false;
  }
}

export function checkLiveScope(config, profile, caseId) {
  const scope = config.access?.resolution?.scope;
  if (config.access?.state !== 'CLEAR' || !scope ||
      scope.environmentId !== config.environmentId || scope.accountHash !== config.qaAccountHash ||
      scope.origin !== 'https://chatgpt.com' || !Array.isArray(scope.profileIds) ||
      !scope.profileIds.includes(profile.profileId) || !Array.isArray(scope.caseIds) ||
      !scope.caseIds.includes(caseId)) throw Error('POLICY_STOP: LIVE account, profile or case is outside the recorded scope');
}
