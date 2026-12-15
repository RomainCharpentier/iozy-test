/**
 * La version servie (F-01) : celle de package.json et le commit construit.
 * Le commit vient de IOZYTEST_COMMIT (posé par le Dockerfile, où .git n'est pas
 * copié), de RENDER_GIT_COMMIT (posé par Render), sinon de git quand le dépôt est là (dev), sinon il reste inconnu.
 */
import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function readVersion() {
  try {
    return JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version ?? null;
  } catch {
    return null;
  }
}

export function readCommit(env) {
  const fromEnv = (env.IOZYTEST_COMMIT || env.RENDER_GIT_COMMIT || '').trim();
  if (fromEnv) return fromEnv.slice(0, 12);
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2000,
    }).trim() || null;
  } catch {
    return null;
  }
}

let cached = null;

/** `{ version, commit }`, lus une fois au premier appel. */
export function appVersion(env = process.env) {
  if (!cached) cached = { version: readVersion(), commit: readCommit(env) };
  return cached;
}
