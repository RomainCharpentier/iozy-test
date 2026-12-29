/**
 * La version servie (F-01) : `1.0.N`, où N est le rang du commit sur main, et le commit.
 * Le commit vient de IOZYTEST_COMMIT (posé par le Dockerfile, où .git n'est pas
 * copié), de RENDER_GIT_COMMIT (posé par Render), sinon de git quand le dépôt est là (dev), sinon il reste inconnu.
 */
import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const COMMITS_URL = 'https://api.github.com/repos/RomainCharpentier/iozy-test/commits';
const RETRY_MS = 10 * 60 * 1000;

/** `1.0`, de package.json : le dernier nombre est celui du commit */
function readSeries() {
  const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  return version.split('.').slice(0, 2).join('.');
}

function git(...args) {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2000,
    }).trim() || null;
  } catch {
    return null;
  }
}

const commitFromEnv = (env) => (env.IOZYTEST_COMMIT || env.RENDER_GIT_COMMIT || '').trim().slice(0, 12);

export function readCommit(env) {
  return commitFromEnv(env) || git('rev-parse', '--short', 'HEAD');
}

/** Les commits de main écrits par le Dockerfile, du plus récent au plus ancien */
function shippedCommits() {
  try {
    return readFileSync(new URL('./commits.txt', import.meta.url), 'utf8');
  } catch {
    return '';
  }
}

/**
 * Le rang du commit (`git rev-list --count`). L'image n'a que la liste des commits ; s'il n'y est
 * pas, GitHub le donne sans jeton (dépôt public) : c'est la dernière page à un commit par page.
 * Repli seulement : la limite de GitHub est par adresse, et Render partage les siennes.
 * `null` si GitHub ne répond pas ou ne connaît pas ce commit.
 */
export async function readBuild(env, fetchImpl = fetch, shipped = shippedCommits()) {
  const commit = commitFromEnv(env);
  if (!commit) return Number(git('rev-list', '--count', 'HEAD')) || null;
  const list = shipped.split('\n').filter(Boolean);
  const index = list.findIndex((hash) => hash.startsWith(commit));
  if (index >= 0) return list.length - index;
  try {
    const res = await fetchImpl(`${COMMITS_URL}?per_page=1&sha=${encodeURIComponent(commit)}`, {
      signal: AbortSignal.timeout(5000),
    });
    const last = res.ok && /[?&]page=(\d+)>; rel="last"/.exec(res.headers.get('link') ?? '');
    return last ? Number(last[1]) : null;
  } catch {
    return null;
  }
}

let cached = null;

/** `{ version, commit }`, lus une fois ; `version` reste null tant que le rang est inconnu. */
export function appVersion(env = process.env) {
  if (!cached) cached = { version: null, commit: readCommit(env) };
  return cached;
}

/** Au démarrage : cherche le rang du commit, et réessaie tant que GitHub ne l'a pas donné. */
export async function loadVersion(env = process.env) {
  const build = await readBuild(env);
  if (build) appVersion(env).version = `${readSeries()}.${build}`;
  else setTimeout(() => loadVersion(env), RETRY_MS).unref();
}
