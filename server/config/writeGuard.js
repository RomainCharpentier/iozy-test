/**
 * Garde des écritures REST de la banque de questions (questions, catégories).
 *
 * Une écriture passe dans l'un de ces cas, dans cet ordre :
 *  1. l'en-tête `X-Iozytest-Admin-Token` vaut `IOZYTEST_ADMIN_TOKEN` (scripts,
 *     IozyTest seul sans IozyCore) ;
 *  2. le cookie de la requête ouvre un compte IozyTest éditeur ou admin (`isEditorRequest`) ;
 *  3. hors production, si aucun jeton n'est réglé : tout passe, avec un
 *     avertissement dans le journal (dev local) ;
 *  4. le cookie de la requête ouvre un compte Iozy non invité : on le relaie à
 *     `${IOZYCORE_API_URL}/api/auth/me` (même site, le cookie suit sous /test).
 * Sinon : 401 avec un message en français.
 *
 * La même règle garde la lecture de la banque entière (`GET /api/questions`,
 * F-02) : qui peut l'éditer peut la lire, les autres jouent sans voir les
 * réponses. `writeGuard.canEdit(req)` la répond sans rien envoyer
 * (`GET /api/editor/status`, A-12).
 */

import { timingSafeEqual } from 'crypto';
import { isEditorRequest as defaultIsEditorRequest } from '../handlers/accountHandlers.js';

const TOKEN_HEADER = 'x-iozytest-admin-token';
const DEFAULT_IOZYCORE_API_URL = 'http://iozycore-api:8080';
const ME_TIMEOUT_MS = 3000;

export const UNAUTHORIZED_MESSAGE =
  'Connecte-toi à ton compte Iozy pour modifier les questions et les catégories.';
export const READ_UNAUTHORIZED_MESSAGE =
  'Réservé à l’éditeur de la banque : connecte-toi à ton compte Iozy.';

const BODYLESS_METHODS = new Set(['GET', 'HEAD', 'DELETE']);

function sameToken(given, expected) {
  if (typeof given !== 'string' || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Vrai si le cookie ouvre un compte Iozy non invité ; faux sur toute erreur. */
async function hasIozyAccount(cookie, apiUrl, fetchImpl) {
  if (!cookie) return false;
  try {
    const response = await fetchImpl(`${apiUrl.replace(/\/+$/, '')}/api/auth/me`, {
      headers: { cookie, accept: 'application/json' },
      signal: AbortSignal.timeout(ME_TIMEOUT_MS),
    });
    if (response.status !== 200) return false;
    const account = await response.json();
    return !!account && account.invite === false;
  } catch {
    return false;
  }
}

/**
 * @param env       les variables lues (process.env par défaut ; injectables en test)
 * @param fetchImpl le fetch utilisé pour joindre IozyCore (injectable en test)
 * @param log       où écrire l'avertissement du mode ouvert
 * @param isEditorRequest vrai si la requête vient d'un compte éditeur ou admin du jeu (injectable en test)
 */
export function createWriteGuard({
  env = process.env,
  fetchImpl = globalThis.fetch,
  log = console.warn,
  isEditorRequest = defaultIsEditorRequest,
} = {}) {
  const token = env.IOZYTEST_ADMIN_TOKEN || '';
  const apiUrl = env.IOZYCORE_API_URL || DEFAULT_IOZYCORE_API_URL;
  const openInDev = env.NODE_ENV !== 'production' && !token;
  let warned = false;

  /** Vrai si la requête peut lire et modifier la banque. */
  async function canEdit(req) {
    if (token && sameToken(req.get(TOKEN_HEADER), token)) return true;
    if (await isEditorRequest(req)) return true;
    // Le mode ouvert avant IozyCore : en dev, IozyCore est souvent injoignable
    // et l'interroger retarderait chaque écriture (un cookie de localhost part
    // vers tous les ports).
    if (openInDev) {
      if (!warned) {
        warned = true;
        log('⚠️  Banque de questions ouverte à tous (hors production, IOZYTEST_ADMIN_TOKEN absent).');
      }
      return true;
    }
    return hasIozyAccount(req.get('cookie'), apiUrl, fetchImpl);
  }

  async function writeGuard(req, res, next) {
    // Une écriture avec un corps doit être du JSON : un formulaire d'un autre
    // site (requête « simple », sans pré-vol CORS) ne passe pas.
    if (!BODYLESS_METHODS.has(req.method) && !req.is('application/json')) {
      return res.status(415).json({ error: 'Le corps de la requête doit être du JSON.' });
    }
    if (await canEdit(req)) return next();
    const message = req.method === 'GET' || req.method === 'HEAD' ? READ_UNAUTHORIZED_MESSAGE : UNAUTHORIZED_MESSAGE;
    return res.status(401).json({ error: message });
  }
  writeGuard.canEdit = canEdit;
  return writeGuard;
}
