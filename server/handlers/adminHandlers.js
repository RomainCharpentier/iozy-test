/**
 * Gestionnaires REST - La gestion des joueurs, réservée aux comptes admin du jeu.
 *
 *   GET    /api/admin/accounts                       → { accounts: [...] }
 *   PATCH  /api/admin/accounts/:id  { pseudo?, role?: 'joueur'|'editeur'|'admin', chat?: booléen } → { account }
 *   POST   /api/admin/accounts/:id/password { password } → { account } (déconnecté partout)
 *   POST   /api/admin/accounts/:id/logout            → { account } (déconnecté partout)
 *   POST   /api/admin/accounts/:id/packs             → { account } (un paquet de plus à ouvrir)
 *   POST   /api/admin/accounts/:id/ban { days: 1|7|null } → { account } (null = toujours ; déconnecté
 *                                                      partout, sorti de ses salons)
 *   DELETE /api/admin/accounts/:id/ban               → { account }
 *   DELETE /api/admin/accounts/:id                   → 204
 *
 * Un admin ne retire ni son propre rôle ni son propre compte et ne se bannit pas : il en reste
 * donc toujours un (`exclusive` : deux admins ne se retirent pas l'un l'autre au même instant) ;
 * un admin d'office (`IOZYTEST_ADMINS`) le reste. Jamais d'empreinte de mot de passe ni de
 * jeton dans une réponse. Écritures en JSON seulement.
 */
import {
  hashPassword, isAdmin, isAdminByEnv, isBanned, isValidPassword, normalizePseudo, roleOf, ROLES, PASSWORD_MIN, PSEUDO_MAX, PSEUDO_MIN,
} from '../domain/account.js';
import { levelOf, normalizeProgress, toPublicLook } from '../domain/progress.js';
import { packsOf } from '../domain/packs.js';
import {
  PseudoTakenError, changeProgressOf, deleteAccount, deleteSessionsOf, listAccounts, updateAccount,
} from '../infrastructure/accountRepository.js';
import { createWriteLock } from '../infrastructure/jsonFile.js';
import { accountOfRequest as defaultAccountOfRequest } from './accountHandlers.js';
import { ejectAccount, setAccountChat } from './roomHandlers.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const BAN_DAYS = [1, 7, null];

const MESSAGES = {
  forbidden: 'Réservé aux administrateurs.',
  missing: 'Ce compte n’existe plus.',
  pseudo: `Pseudo de ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères : lettres, chiffres, espace, point, tiret.`,
  password: `Mot de passe d’au moins ${PASSWORD_MIN} caractères.`,
  taken: 'Ce pseudo est déjà pris.',
  role: 'Rôle inconnu : « joueur », « editeur » ou « admin ».',
  selfRole: 'Tu ne peux pas retirer ton propre rôle d’admin.',
  envRole: 'Cet admin l’est par la configuration du serveur (IOZYTEST_ADMINS).',
  selfDelete: 'Tu ne peux pas supprimer ton propre compte d’ici.',
  selfBan: 'Tu ne peux pas te bannir toi-même.',
  ban: 'Durée : 1 jour, 7 jours ou toujours.',
  chat: 'Chat : oui ou non.',
  json: 'Le corps de la requête doit être du JSON.',
};

/** Ce qu'un admin voit d'un compte : jamais l'empreinte du mot de passe */
export function toAdminAccount({ account, sessions = 0, lastLoginAt = null }, now = Date.now()) {
  const progress = normalizeProgress(account.progress);
  return {
    id: account.id,
    pseudo: account.pseudo,
    createdAt: account.createdAt,
    level: levelOf(progress.xp),
    games: progress.games,
    wins: progress.wins,
    packs: packsOf(progress, levelOf(progress.xp)).available,
    role: roleOf(account),
    admin: isAdmin(account),
    adminByEnv: isAdminByEnv(account),
    sessions,
    lastLoginAt,
    look: toPublicLook(account.look, { seed: account.id }),
    ban: isBanned(account, now) ? { until: account.ban.until } : null,
    chat: !account.chatOff,
  };
}

/**
 * @param accountOfRequest le compte connecté d'une requête (injectable en test)
 * @param now              horloge injectable (tests)
 */
export function createAdminHandlers({ accountOfRequest = defaultAccountOfRequest, now = Date.now } = {}) {
  /** L'admin connecté, sinon répond 401/403 et renvoie null */
  async function requireAdmin(req, res) {
    const me = await accountOfRequest(req);
    if (!me) {
      res.status(401).json({ error: 'Connecte-toi à ton compte.' });
      return null;
    }
    if (!isAdmin(me)) {
      res.status(403).json({ error: MESSAGES.forbidden });
      return null;
    }
    return me;
  }

  function readBody(req, res) {
    if (!req.is('application/json')) {
      res.status(415).json({ error: MESSAGES.json });
      return null;
    }
    return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  }

  async function findEntry(id) {
    return (await listAccounts(now())).find(entry => entry.account.id === id) ?? null;
  }

  async function reply(res, id) {
    const entry = await findEntry(id);
    if (!entry) return res.status(404).json({ error: MESSAGES.missing });
    res.json({ account: toAdminAccount(entry, now()) });
  }

  async function list(req, res) {
    if (!(await requireAdmin(req, res))) return;
    res.set('Cache-Control', 'no-store');
    const entries = await listAccounts(now());
    const accounts = entries
      .map(entry => toAdminAccount(entry, now()))
      .sort((a, b) => ROLES.indexOf(b.role) - ROLES.indexOf(a.role) || a.pseudo.localeCompare(b.pseudo, 'fr'));
    res.json({ accounts });
  }

  async function update(req, res) {
    const me = await requireAdmin(req, res);
    if (!me) return;
    const body = readBody(req, res);
    if (!body) return;
    const target = (await findEntry(req.params.id))?.account;
    if (!target) return res.status(404).json({ error: MESSAGES.missing });
    const change = {};
    if (body.pseudo !== undefined) {
      const pseudo = normalizePseudo(body.pseudo);
      if (!pseudo) return res.status(400).json({ error: MESSAGES.pseudo, field: 'pseudo' });
      change.pseudo = pseudo;
      // Un admin d'office renommé garde son rôle (la variable ne le reconnaîtrait plus)
      if (isAdminByEnv(target)) change.role = 'admin';
    }
    if (body.role !== undefined) {
      if (!ROLES.includes(body.role)) return res.status(400).json({ error: MESSAGES.role, field: 'role' });
      if (body.role !== 'admin') {
        if (target.id === me.id) return res.status(400).json({ error: MESSAGES.selfRole, field: 'role' });
        if (isAdminByEnv(target)) return res.status(400).json({ error: MESSAGES.envRole, field: 'role' });
      }
      change.role = body.role === 'joueur' ? null : body.role;
    }
    if (body.chat !== undefined) {
      if (typeof body.chat !== 'boolean') return res.status(400).json({ error: MESSAGES.chat, field: 'chat' });
      change.chatOff = !body.chat;
    }
    try {
      await updateAccount(target.id, change, now());
      if (body.chat !== undefined) setAccountChat(target.id, body.chat);
    } catch (error) {
      if (error instanceof PseudoTakenError) return res.status(409).json({ error: MESSAGES.taken, field: 'pseudo' });
      throw error;
    }
    await reply(res, target.id);
  }

  async function setPassword(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const body = readBody(req, res);
    if (!body) return;
    const target = (await findEntry(req.params.id))?.account;
    if (!target) return res.status(404).json({ error: MESSAGES.missing });
    if (!isValidPassword(body.password)) return res.status(400).json({ error: MESSAGES.password, field: 'password' });
    await updateAccount(target.id, { passwordHash: await hashPassword(body.password) }, now());
    // L'ancien mot de passe ne doit plus ouvrir de session : tout le monde dehors
    await deleteSessionsOf(target.id, now());
    await reply(res, target.id);
  }

  async function logoutEverywhere(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const target = (await findEntry(req.params.id))?.account;
    if (!target) return res.status(404).json({ error: MESSAGES.missing });
    await deleteSessionsOf(target.id, now());
    await reply(res, target.id);
  }

  async function givePack(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const given = await changeProgressOf(req.params.id, account => {
      const progress = normalizeProgress(account.progress);
      return { progress: { ...progress, gifts: progress.gifts + 1 } };
    }, now());
    if (!given) return res.status(404).json({ error: MESSAGES.missing });
    await reply(res, req.params.id);
  }

  async function ban(req, res) {
    const me = await requireAdmin(req, res);
    if (!me) return;
    const body = readBody(req, res);
    if (!body) return;
    const target = (await findEntry(req.params.id))?.account;
    if (!target) return res.status(404).json({ error: MESSAGES.missing });
    if (target.id === me.id) return res.status(400).json({ error: MESSAGES.selfBan });
    if (isAdminByEnv(target)) return res.status(400).json({ error: MESSAGES.envRole });
    if (!BAN_DAYS.includes(body.days)) return res.status(400).json({ error: MESSAGES.ban, field: 'days' });
    const until = body.days === null ? null : new Date(now() + body.days * DAY_MS).toISOString();
    await updateAccount(target.id, { ban: { until } }, now());
    await deleteSessionsOf(target.id, now());
    ejectAccount(target.id);
    await reply(res, target.id);
  }

  async function unban(req, res) {
    if (!(await requireAdmin(req, res))) return;
    if (!(await updateAccount(req.params.id, { ban: null }, now()))) return res.status(404).json({ error: MESSAGES.missing });
    await reply(res, req.params.id);
  }

  async function remove(req, res) {
    const me = await requireAdmin(req, res);
    if (!me) return;
    if (req.params.id === me.id) return res.status(400).json({ error: MESSAGES.selfDelete });
    const deleted = await deleteAccount(req.params.id, now());
    if (!deleted) return res.status(404).json({ error: MESSAGES.missing });
    res.status(204).end();
  }

  /** Une erreur inattendue devient un 500 lisible, jamais un crash */
  const safe = fn => (req, res) => fn(req, res).catch(error => {
    console.error('[admin]', error);
    if (!res.headersSent) res.status(500).json({ error: 'Erreur serveur.' });
  });

  // L'un après l'autre, rôle de l'admin relu à chaque fois
  const withLock = createWriteLock();
  const exclusive = fn => (req, res) => withLock(() => fn(req, res));

  return {
    list: safe(list),
    update: safe(exclusive(update)),
    givePack: safe(givePack),
    ban: safe(exclusive(ban)),
    unban: safe(unban),
    setPassword: safe(setPassword),
    logoutEverywhere: safe(logoutEverywhere),
    remove: safe(exclusive(remove)),
  };
}
