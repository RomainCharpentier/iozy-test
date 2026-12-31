/**
 * Domaine métier - Les comptes du jeu (un compte par app : rien de commun avec IozyCore).
 *
 * Un compte = un pseudo unique (sans tenir compte des majuscules ni des accents), un mot
 * de passe (seule son empreinte scrypt est gardée) et un avatar. La session est un jeton
 * aléatoire posé dans un cookie HttpOnly ; le serveur n'en garde que l'empreinte.
 *
 * Account = { id, pseudo, pseudoKey, passwordHash, avatar, createdAt, updatedAt, role?, ban?, chatOff? }
 * Posés par un admin, vus de lui seul : `ban: { until }` (ISO, ou null = toujours) ferme le compte
 * et ses sessions, `chatOff: true` lui coupe le chat.
 * Rôles emboîtés (`role`, absent = joueur) :
 *  - 'editeur' : gère la banque de sons (les extraits) ;
 *  - 'admin' (ou un pseudo de `IOZYTEST_ADMINS`) : éditeur, plus la gestion des joueurs
 *    et toutes les pièces du personnage.
 * Session = { tokenHash, accountId, expiresAt }
 */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { levelProgress, normalizeProgress, toPublicLook } from './progress.js';

const scryptAsync = promisify(scrypt);

export const PSEUDO_MIN = 2;
export const PSEUDO_MAX = 20;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const SESSION_DAYS = 30;
export const SESSION_COOKIE = 'iozytest_session';

const KEY_LENGTH = 64;
// Lettres (accents compris), chiffres, espace, point, tiret, tiret bas, apostrophe
const PSEUDO_REGEX = /^[\p{L}\p{N}][\p{L}\p{N} ._'’-]*$/u;
const TOKEN_REGEX = /^[A-Za-z0-9_-]{32,128}$/;

/** Pseudo saisi : 2 à 20 caractères permis après trim (espaces répétés réduits), sinon null */
export function normalizePseudo(pseudo) {
  if (typeof pseudo !== 'string') return null;
  const trimmed = pseudo.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (trimmed.length < PSEUDO_MIN || trimmed.length > PSEUDO_MAX) return null;
  return PSEUDO_REGEX.test(trimmed) ? trimmed : null;
}

/** La clé d'unicité d'un pseudo : « Léa » et « lea » sont le même */
export function pseudoKeyOf(pseudo) {
  return pseudo.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, "'");
}

export function isValidPassword(password) {
  return typeof password === 'string' && password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX;
}

/** Empreinte `scrypt$<sel>$<clé>` (base64url) */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

/** Vrai si le mot de passe correspond à l'empreinte (comparaison à temps constant) */
export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const [scheme, saltText, keyText] = stored.split('$');
  if (scheme !== 'scrypt' || !saltText || !keyText) return false;
  const expected = Buffer.from(keyText, 'base64url');
  const key = await scryptAsync(password, Buffer.from(saltText, 'base64url'), expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Un nouveau jeton de session (jamais gardé tel quel par le serveur) */
export function newSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function isValidSessionToken(token) {
  return typeof token === 'string' && TOKEN_REGEX.test(token);
}

export function sessionTokenHash(token) {
  return createHash('sha256').update(`session:${token}`).digest('hex');
}

/** Le jeton de session d'un en-tête Cookie, ou null */
export function sessionTokenFromCookie(cookieHeader) {
  if (typeof cookieHeader !== 'string' || cookieHeader === '') return null;
  for (const part of cookieHeader.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== SESSION_COOKIE) continue;
    const value = part.slice(index + 1).trim();
    return isValidSessionToken(value) ? value : null;
  }
  return null;
}

/**
 * Les pseudos administrateurs d'office (`IOZYTEST_ADMINS`, séparés par des virgules), en
 * clés. Sans la variable : « admin » hors production, personne en production (un pseudo
 * libre ne doit pas suffire à devenir admin d'un serveur public).
 */
export function adminPseudoKeys(env = process.env) {
  const raw = env.IOZYTEST_ADMINS ?? (env.NODE_ENV === 'production' ? '' : 'admin');
  return raw.split(',').map(p => p.trim()).filter(Boolean).map(pseudoKeyOf);
}

/** L'admin d'office (par la variable) : son rôle ne se retire pas depuis l'app */
export function isAdminByEnv(account, env = process.env) {
  return Boolean(account) && adminPseudoKeys(env).includes(account.pseudoKey);
}

export const ROLES = ['joueur', 'editeur', 'admin'];

export function isAdmin(account, env = process.env) {
  return Boolean(account) && (account.role === 'admin' || isAdminByEnv(account, env));
}

/** Peut gérer la banque de sons : un éditeur, et tout admin */
export function isEditor(account, env = process.env) {
  return Boolean(account) && (account.role === 'editeur' || isAdmin(account, env));
}

/** Le rôle effectif d'un compte : 'admin', 'editeur' ou 'joueur' */
export function roleOf(account, env = process.env) {
  if (isAdmin(account, env)) return 'admin';
  return isEditor(account, env) ? 'editeur' : 'joueur';
}

/** Banni en ce moment (un bannissement passé ne compte plus) */
export function isBanned(account, now = Date.now()) {
  if (!account?.ban) return false;
  return account.ban.until === null || Date.parse(account.ban.until) > now;
}

/** Ce que le client voit d'un compte : jamais l'id, l'empreinte ni la clé */
export function toPublicAccount(account) {
  const { level, xp, from, to } = levelProgress(normalizeProgress(account.progress).xp);
  return {
    ...(isAdmin(account) ? { admin: true } : {}),
    ...(isEditor(account) ? { editor: true } : {}),
    pseudo: account.pseudo,
    avatar: account.avatar,
    createdAt: account.createdAt,
    level,
    // Le chemin parcouru dans le niveau : la barre de l'en-tête
    levelPercent: Math.floor((100 * (xp - from)) / (to - from)),
    look: toPublicLook(account.look, { seed: account.id }),
  };
}
