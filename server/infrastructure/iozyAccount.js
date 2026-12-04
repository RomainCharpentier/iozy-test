/**
 * Infrastructure - Le compte Iozy derrière un cookie (phase 7).
 *
 * Relaie le cookie à `${IOZYCORE_API_URL}/api/auth/me` (même règle que
 * `config/writeGuard.js`, délai 3 s) et rend `{ id }` pour un compte non invité qui a
 * un id, sinon null (toute erreur → null). Réponses gardées 5 min par empreinte du
 * cookie (jamais le cookie lui-même). Sous `NODE_ENV=test` ou sans cookie : null,
 * sans réseau.
 */
import { createHash } from 'node:crypto';

const DEFAULT_IOZYCORE_API_URL = 'http://iozycore-api:8080';
const ME_TIMEOUT_MS = 3000;
export const ACCOUNT_CACHE_MS = 5 * 60 * 1000;
const CACHE_MAX = 1000;

const cache = new Map();

/** Vide le cache (tests) */
export function clearAccountCache() {
  cache.clear();
}

function fingerprint(apiUrl, cookie) {
  return createHash('sha256').update(`${apiUrl}\u0000${cookie}`).digest('hex');
}

function remember(key, value, now) {
  if (cache.size >= CACHE_MAX) {
    for (const [k, entry] of cache) if (entry.expiresAt <= now) cache.delete(k);
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  }
  cache.set(key, { value, expiresAt: now + ACCOUNT_CACHE_MS });
}

/**
 * @param cookie    l'en-tête Cookie de la requête ou de la poignée de main socket
 * @param env       variables lues (process.env par défaut)
 * @param fetchImpl fetch injectable (tests)
 * @param now       horloge injectable (tests)
 */
export async function lookupAccount(cookie, { env = process.env, fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  if (typeof cookie !== 'string' || cookie === '' || env.NODE_ENV === 'test') return null;
  const apiUrl = (env.IOZYCORE_API_URL || DEFAULT_IOZYCORE_API_URL).replace(/\/+$/, '');
  const key = fingerprint(apiUrl, cookie);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now()) return cached.value;

  let value = null;
  try {
    const response = await fetchImpl(`${apiUrl}/api/auth/me`, {
      headers: { cookie, accept: 'application/json' },
      signal: AbortSignal.timeout(ME_TIMEOUT_MS),
    });
    if (response.status === 200) {
      const account = await response.json();
      const id = account?.id;
      if (account && account.invite === false && (typeof id === 'string' ? id !== '' : typeof id === 'number')) {
        value = { id: String(id) };
      }
    }
    // Une réponse d'IozyCore (même un refus) est gardée ; une panne réseau, non
    remember(key, value, now());
  } catch {
    return null;
  }
  return value;
}
