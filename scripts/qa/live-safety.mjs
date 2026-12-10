import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {acquireLock, sha256} from './contracts.mjs';

export function selectLiveCases(args, obligations) {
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
  return acquireLock(path.join(directory, accountHash + '.lock'), details);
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
