/**
 * Infrastructure - Les comptes du jeu et leurs sessions : `{ accounts: [], sessions: [] }`.
 * Fichier : `ACCOUNTS_FILE` (tests), sinon `data/accounts.json` (gitignoré).
 * Mêmes garanties que les autres fichiers (`jsonFile.js`). Les sessions expirées sont
 * retirées à chaque écriture et ignorées à la lecture.
 */
import { randomUUID } from 'node:crypto';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';
import { dataFilePath } from './dataFile.js';
import { SESSION_DAYS, adminPseudoKeys, isAdmin, isBanned, newSessionToken, pseudoKeyOf, sessionTokenHash } from '../domain/account.js';
import { applyGame, emptyProgress } from '../domain/progress.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Appareils connectés en même temps à un compte */
const SESSIONS_MAX = 20;

export function getAccountsFile() {
  return dataFilePath('ACCOUNTS_FILE', 'accounts.json');
}

export class PseudoTakenError extends Error {
  constructor() {
    super('Ce pseudo est déjà pris.');
    this.name = 'PseudoTakenError';
  }
}

const withWriteLock = createWriteLock();

/**
 * Le pseudo est à un autre, ou c'est celui d'un admin d'office (`IOZYTEST_ADMINS`) alors qu'il y a
 * déjà un admin : libéré par un changement de nom, il ferait un admin du premier qui le prend.
 */
function isPseudoTaken(accounts, pseudoKey, id) {
  const others = accounts.filter(a => a.id !== id);
  return others.some(a => a.pseudoKey === pseudoKey)
    || (adminPseudoKeys().includes(pseudoKey) && others.some(a => isAdmin(a)));
}

function isData(d) {
  return d !== null && typeof d === 'object' && Array.isArray(d.accounts) && Array.isArray(d.sessions);
}

async function readAll({ recent = false } = {}) {
  return readJsonFile(getAccountsFile(), {
    empty: () => ({ accounts: [], sessions: [] }),
    isValid: isData,
    label: 'Fichier des comptes illisible',
    recent,
  });
}

async function writeAll(data, now = Date.now()) {
  await writeJsonFile(getAccountsFile(), {
    accounts: data.accounts,
    sessions: data.sessions.filter(s => s.expiresAt > now),
  });
}

export async function findAccountByPseudo(pseudo) {
  const key = pseudoKeyOf(pseudo);
  return (await readAll()).accounts.find(a => a.pseudoKey === key) ?? null;
}

/** Pour afficher une carte de joueur (lecture récente) */
export async function findAccountById(id) {
  return (await readAll({ recent: true })).accounts.find(a => a.id === id) ?? null;
}

/** Crée un compte ; PseudoTakenError si le pseudo (à la casse et aux accents près) existe */
export function createAccount({ pseudo, passwordHash, avatar }, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    const pseudoKey = pseudoKeyOf(pseudo);
    if (isPseudoTaken(data.accounts, pseudoKey)) throw new PseudoTakenError();
    const at = new Date(now).toISOString();
    const account = { id: randomUUID(), pseudo, pseudoKey, passwordHash, avatar, progress: emptyProgress(), createdAt: at, updatedAt: at };
    await writeAll({ ...data, accounts: [...data.accounts, account] }, now);
    return account;
  });
}

/** Tous les comptes, avec leur nombre de sessions ouvertes et leur dernière connexion connue (gestion des joueurs) */
export async function listAccounts(now = Date.now()) {
  const data = await readAll();
  return data.accounts.map(account => {
    const open = data.sessions.filter(s => s.accountId === account.id && s.expiresAt > now);
    const last = Math.max(...open.map(s => s.expiresAt)) - SESSION_DAYS * DAY_MS;
    return { account, sessions: open.length, lastLoginAt: open.length ? new Date(last).toISOString() : null };
  });
}

/** Change le pseudo, l'avatar, le look, le rôle, le mot de passe, les amis, le bannissement et/ou le chat ; PseudoTakenError si le pseudo est à quelqu'un d'autre */
export function updateAccount(id, { pseudo, avatar, look, role, passwordHash, friends, prefs, ban, chatOff }, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    const index = data.accounts.findIndex(a => a.id === id);
    if (index < 0) return null;
    const next = { ...data.accounts[index], updatedAt: new Date(now).toISOString() };
    if (pseudo !== undefined) {
      const pseudoKey = pseudoKeyOf(pseudo);
      if (pseudoKey !== next.pseudoKey && isPseudoTaken(data.accounts, pseudoKey, id)) throw new PseudoTakenError();
      next.pseudo = pseudo;
      next.pseudoKey = pseudoKey;
    }
    if (avatar !== undefined) next.avatar = avatar;
    // Une fonction calcule le look depuis la version à jour (deux pièces portées à la suite)
    if (look !== undefined) next.look = typeof look === 'function' ? look(next) : look;
    // 'admin' ou 'editeur' gardés ; null ou 'joueur' retirent le rôle
    if (role === 'admin' || role === 'editeur') next.role = role;
    else if (role !== undefined) delete next.role;
    if (passwordHash !== undefined) next.passwordHash = passwordHash;
    if (friends !== undefined) next.friends = typeof friends === 'function' ? friends(next.friends ?? []) : friends;
    if (prefs !== undefined) next.prefs = prefs;
    if (ban) next.ban = ban;
    else if (ban === null) delete next.ban;
    if (chatOff) next.chatOff = true;
    else if (chatOff === false) delete next.chatOff;
    const accounts = [...data.accounts];
    accounts[index] = next;
    await writeAll({ ...data, accounts }, now);
    return next;
  });
}

/**
 * Ajoute une partie terminée à la progression du compte (`domain/progress.js`).
 * Renvoie `gained` (expérience, niveau, succès, paquets gagnés), ou null sans compte.
 */
export function recordGameForAccount(id, summary, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    const index = data.accounts.findIndex(a => a.id === id);
    if (index < 0) return null;
    const { progress, gained } = applyGame(data.accounts[index].progress, summary, new Date(now).toISOString());
    const accounts = [...data.accounts];
    accounts[index] = { ...accounts[index], progress };
    await writeAll({ ...data, accounts }, now);
    return gained;
  });
}

/**
 * Change la progression d'un compte sous le verrou : `change(progress)` rend `{ progress, ...résultat }`
 * ou `{ error }` (rien n'est écrit). Renvoie ce résultat, ou null sans compte. Paquets et éclats.
 */
export function changeProgressOf(id, change, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    const index = data.accounts.findIndex(a => a.id === id);
    if (index < 0) return null;
    const result = change(data.accounts[index]);
    if (result.error) return result;
    const accounts = [...data.accounts];
    accounts[index] = { ...accounts[index], progress: result.progress, updatedAt: new Date(now).toISOString() };
    await writeAll({ ...data, accounts }, now);
    return { ...result, account: accounts[index] };
  });
}

/** Ouvre une session ; renvoie `{ token, expiresAt }` (le jeton n'est gardé qu'en empreinte) */
export function createSession(accountId, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    const token = newSessionToken();
    const expiresAt = now + SESSION_DAYS * DAY_MS;
    // Les plus anciennes sessions d'un compte cèdent la place
    const extra = data.sessions.filter(s => s.accountId === accountId).slice(0, 1 - SESSIONS_MAX);
    const kept = data.sessions.filter(s => !extra.includes(s));
    await writeAll({ ...data, sessions: [...kept, { tokenHash: sessionTokenHash(token), accountId, expiresAt }] }, now);
    return { token, expiresAt };
  });
}

/** Le compte d'un jeton de session encore valide, ou null */
export async function findSessionAccount(token, now = Date.now()) {
  return (await readSession(token, now)).account;
}

/** Le compte d'un jeton (ou null) et tous les comptes, en une seule lecture */
export async function readSession(token, now = Date.now()) {
  const data = await readAll({ recent: true });
  const tokenHash = sessionTokenHash(token);
  const session = data.sessions.find(s => s.tokenHash === tokenHash && s.expiresAt > now);
  const account = session ? data.accounts.find(a => a.id === session.accountId) : null;
  // Une session ouverte pendant qu'on bannit le compte ne l'ouvre pas
  return { account: account && !isBanned(account, now) ? account : null, accounts: data.accounts };
}

/** Ferme toutes les sessions d'un compte (déconnecté partout), sauf celle de `keepToken` */
export function deleteSessionsOf(accountId, now = Date.now(), keepToken = null) {
  const kept = keepToken && sessionTokenHash(keepToken);
  return withWriteLock(async () => {
    const data = await readAll();
    await writeAll({ ...data, sessions: data.sessions.filter(s => s.accountId !== accountId || s.tokenHash === kept) }, now);
  });
}

/** Supprime un compte et ses sessions ; faux s'il n'existait pas */
export function deleteAccount(id, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    if (!data.accounts.some(a => a.id === id)) return false;
    await writeAll({
      accounts: data.accounts
        .filter(a => a.id !== id)
        .map(a => (a.friends?.includes(id) ? { ...a, friends: a.friends.filter(other => other !== id) } : a)),
      sessions: data.sessions.filter(s => s.accountId !== id),
    }, now);
    return true;
  });
}

export function deleteSession(token, now = Date.now()) {
  return withWriteLock(async () => {
    const data = await readAll();
    const tokenHash = sessionTokenHash(token);
    if (!data.sessions.some(s => s.tokenHash === tokenHash)) return;
    await writeAll({ ...data, sessions: data.sessions.filter(s => s.tokenHash !== tokenHash) }, now);
  });
}
