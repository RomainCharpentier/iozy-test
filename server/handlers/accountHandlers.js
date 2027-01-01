/**
 * Gestionnaires REST - Les comptes du jeu (un compte par app, rien de commun avec IozyCore).
 *
 *   POST  /api/account/signup  { pseudo, password, avatar? } → 201 { account }, pose le cookie
 *   POST  /api/account/login   { pseudo, password }          → { account }, pose le cookie
 *   POST  /api/account/logout                                → 204, retire le cookie
 *   GET   /api/account/me                                    → { account } (null sans session)
 *   PATCH /api/account/me      { pseudo?, avatar?, look? }   → { account }
 *   GET   /api/account/progress                              → niveau, succès, paquets, catalogue
 *   POST  /api/account/packs/open                            → { pieces, progress } (409 sans paquet)
 *   POST  /api/account/pieces/buy { slot, id }               → { progress } (400 : éclats, déjà à soi)
 *   GET   /api/account/prefs                                 → { favoriteThemes, gameTypes }
 *   PUT   /api/account/prefs  { favoriteThemes, gameTypes } → les mêmes, nettoyées
 *   POST  /api/account/password { current, password }        → 204, autres sessions fermées
 *   POST  /api/account/delete { current }                    → 204, compte supprimé, nom effacé des soirées
 *
 * Écritures en JSON seulement (un formulaire d'un autre site ne passe pas) ; cookie
 * HttpOnly, SameSite=Lax, Secure derrière HTTPS. Trop d'échecs de connexion depuis une
 * même adresse : 429 pendant 15 min. `lookupAccount(cookie)` sert aux salons et aux soirées.
 */
import {
  SESSION_COOKIE, SESSION_DAYS, hashPassword, isValidPassword, normalizePseudo,
  sessionTokenFromCookie, toPublicAccount, verifyPassword, PASSWORD_MIN, PSEUDO_MIN, PSEUDO_MAX,
  isAdmin, isAdminByEnv, isBanned, isEditor, pseudoKeyOf,
} from '../domain/account.js';
import {
  PseudoTakenError, changeProgressOf, createAccount, createSession, deleteAccount, deleteSession, deleteSessionsOf, findAccountByPseudo,
  findSessionAccount, readSession, listAccounts, updateAccount,
} from '../infrastructure/accountRepository.js';
import { normalizeAvatar } from './validation.js';
import { clientIp, createCounter } from '../config/rateLimit.js';
import {
  buyPieceFor, checkLook, isBaseAllowed, normalizeProgress, openPackFor, toPublicLook, toPublicProgress,
  unlockProgressOf,
} from '../domain/progress.js';
import { DEFAULT_AVATAR } from '../domain/room.js';
import { friendsView, INVITE_TTL_MS, withFriend } from '../domain/friends.js';
import { normalizePrefs } from '../domain/prefs.js';
import { accountKeyOf } from '../domain/identity.js';
import { eraseIdentity } from '../infrastructure/eveningRepository.js';
import { roomRepository } from '../infrastructure/roomRepository.js';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
/** Par pseudo, toutes adresses confondues : au-dessus de ce qu'une seule adresse peut user */
const PSEUDO_MAX_FAILURES = 30;
/** Comptes créés par adresse et par heure : une soirée entière derrière la même box */
const SIGNUP_WINDOW_MS = 60 * 60 * 1000;
const SIGNUP_MAX = 30;
const MESSAGES = {
  pseudo: `Pseudo de ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères : lettres, chiffres, espace, point, tiret.`,
  password: `Mot de passe d’au moins ${PASSWORD_MIN} caractères.`,
  taken: 'Ce pseudo est déjà pris.',
  wrong: 'Pseudo ou mot de passe incorrect.',
  current: 'Ce n’est pas ton mot de passe actuel.',
  throttled: 'Trop d’essais. Réessaie dans quelques minutes.',
  signedOut: 'Tu n’es pas connecté.',
  adminDelete: 'Un compte admin ne se supprime pas d’ici.',
  json: 'Le corps de la requête doit être du JSON.',
};

const BAN_DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Paris' });
const banMessage = ({ until }) => (until ? `Ce compte est banni jusqu’au ${BAN_DATE.format(new Date(until))}.` : 'Ce compte est banni.');

/**
 * Le compte d'un en-tête Cookie : `{ id, avatar, look, progress, chatOff? }` (look public, prêt à
 * diffuser), sinon null (jamais d'erreur)
 */
export async function lookupAccount(cookie) {
  const token = sessionTokenFromCookie(cookie);
  if (!token) return null;
  try {
    const account = await findSessionAccount(token);
    return account
      ? { id: account.id, avatar: account.avatar, look: toPublicLook(account.look, { seed: account.id }), progress: normalizeProgress(account.progress), ...(account.chatOff ? { chatOff: true } : {}) }
      : null;
  } catch {
    return null;
  }
}

/** Le compte de la session d'une requête (cookie), ou null ; jamais d'erreur */
export async function accountOfRequest(req) {
  const token = sessionTokenFromCookie(req.get('cookie'));
  if (!token) return null;
  try {
    return await findSessionAccount(token);
  } catch {
    return null;
  }
}

/** Vrai si la requête vient d'un compte qui gère la banque (éditeur ou admin) */
export async function isEditorRequest(req) {
  return isEditor(await accountOfRequest(req));
}

/**
 * @param basePath le préfixe du site (chemin du cookie)
 * @param now      horloge injectable (tests)
 * @param onLook   un compte a changé d'apparence (id) : ses salons à prévenir
 * @param rng      tirage des paquets, `() => [0, 1)` (tests)
 */
export function createAccountHandlers({ basePath = '', now = Date.now, rng = Math.random, onLook = () => {} } = {}) {
  const attempts = createCounter({ windowMs: LOGIN_WINDOW_MS, now });
  const signups = createCounter({ windowMs: SIGNUP_WINDOW_MS, now });

  function cookieOptions(req) {
    const secure = req.secure || req.get('x-forwarded-proto') === 'https';
    return `Path=${basePath || '/'}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
  }

  function setSessionCookie(req, res, token) {
    res.append('Set-Cookie', `${SESSION_COOKIE}=${token}; Max-Age=${SESSION_DAYS * 24 * 60 * 60}; ${cookieOptions(req)}`);
  }

  function clearSessionCookie(req, res) {
    res.append('Set-Cookie', `${SESSION_COOKIE}=; Max-Age=0; ${cookieOptions(req)}`);
  }

  function readBody(req, res) {
    if (!req.is('application/json')) {
      res.status(415).json({ error: MESSAGES.json });
      return null;
    }
    return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  }

  async function currentAccount(req) {
    const token = sessionTokenFromCookie(req.get('cookie'));
    return token ? { token, account: await findSessionAccount(token, now()) } : { token: null, account: null };
  }

  async function signup(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const pseudo = normalizePseudo(body.pseudo);
    if (!pseudo) return res.status(400).json({ error: MESSAGES.pseudo, field: 'pseudo' });
    if (!isValidPassword(body.password)) return res.status(400).json({ error: MESSAGES.password, field: 'password' });
    if (signups.hit(clientIp(req.headers, req.ip)) > SIGNUP_MAX) return res.status(429).json({ error: MESSAGES.throttled });
    try {
      const account = await createAccount({
        pseudo,
        passwordHash: await hashPassword(body.password),
        // Un nouveau compte n'a que les personnages libres
        avatar: isBaseAllowed(normalizeAvatar(body.avatar, DEFAULT_AVATAR), normalizeProgress(null))
          ? normalizeAvatar(body.avatar, DEFAULT_AVATAR)
          : DEFAULT_AVATAR,
      }, now());
      const { token } = await createSession(account.id, now());
      setSessionCookie(req, res, token);
      res.status(201).json({ account: toPublicAccount(account) });
    } catch (error) {
      if (error instanceof PseudoTakenError) return res.status(409).json({ error: MESSAGES.taken, field: 'pseudo' });
      throw error;
    }
  }

  async function login(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const ip = clientIp(req.headers, req.ip);
    // Compté avant de vérifier : cent essais lancés ensemble ne passent pas tous
    if (attempts.hit(ip) > LOGIN_MAX_FAILURES) return res.status(429).json({ error: MESSAGES.throttled });
    const pseudo = normalizePseudo(body.pseudo);
    // Compté aussi pour un pseudo inconnu : le frein ne dit pas qui existe
    const pseudoKey = pseudo && `pseudo:${pseudoKeyOf(pseudo)}`;
    if (pseudoKey && attempts.hit(pseudoKey) > PSEUDO_MAX_FAILURES) return res.status(429).json({ error: MESSAGES.throttled });
    const account = pseudo ? await findAccountByPseudo(pseudo) : null;
    // Même travail et même réponse que le pseudo existe ou non
    const ok = await verifyPassword(
      typeof body.password === 'string' ? body.password : '',
      account?.passwordHash ?? 'scrypt$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86)
    );
    if (!account || !ok) return res.status(401).json({ error: MESSAGES.wrong });
    // Seul cet essai est oublié : se connecter chez soi ne rend pas d'essais contre les autres
    attempts.undo(ip);
    attempts.undo(pseudoKey);
    // Dit seulement à qui connaît le mot de passe
    if (isBanned(account, now())) return res.status(403).json({ error: banMessage(account.ban) });
    const { token } = await createSession(account.id, now());
    setSessionCookie(req, res, token);
    res.json({ account: toPublicAccount(account) });
  }

  async function logout(req, res) {
    const token = sessionTokenFromCookie(req.get('cookie'));
    if (token) await deleteSession(token, now());
    clearSessionCookie(req, res);
    res.status(204).end();
  }

  /** Le mot de passe actuel, redemandé avant un geste grave ; faux : la réponse est déjà partie */
  async function confirmPassword(res, account, current) {
    // Un compteur à part : qui s'acharne sur la connexion n'empêche pas de changer de mot de passe
    const key = `change:${account.id}`;
    if (attempts.hit(key) > LOGIN_MAX_FAILURES) {
      res.status(429).json({ error: MESSAGES.throttled });
      return false;
    }
    if (!(await verifyPassword(typeof current === 'string' ? current : '', account.passwordHash))) {
      res.status(400).json({ error: MESSAGES.current, field: 'current' });
      return false;
    }
    attempts.undo(key);
    return true;
  }

  /** Supprime le compte connecté : ses sessions, ses liens d'amis, son nom dans les soirées */
  async function removeMe(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    // Le dernier admin laisserait le jeu sans personne pour le gérer
    if (isAdmin(account)) return res.status(400).json({ error: MESSAGES.adminDelete });
    if (!(await confirmPassword(res, account, body.current))) return;
    // D'abord le nom : une panne ici laisse le compte, donc de quoi recommencer
    await eraseIdentity({ deviceKey: null, accountKey: accountKeyOf(account.id) });
    await deleteAccount(account.id, now());
    clearSessionCookie(req, res);
    res.status(204).end();
  }

  /** Change le mot de passe du compte connecté et ferme ses autres sessions */
  async function changePassword(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const { token, account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    if (!isValidPassword(body.password)) return res.status(400).json({ error: MESSAGES.password, field: 'password' });
    if (!(await confirmPassword(res, account, body.current))) return;
    await updateAccount(account.id, { passwordHash: await hashPassword(body.password) }, now());
    await deleteSessionsOf(account.id, now(), token);
    res.status(204).end();
  }

  async function me(req, res) {
    const { token, account } = await currentAccount(req);
    // Un cookie qui ne mène plus à rien (session expirée) est retiré
    if (token && !account) clearSessionCookie(req, res);
    res.set('Cache-Control', 'no-store');
    res.json({ account: account ? toPublicAccount(account) : null });
  }

  async function update(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const change = {};
    if (body.pseudo !== undefined) {
      const pseudo = normalizePseudo(body.pseudo);
      if (!pseudo) return res.status(400).json({ error: MESSAGES.pseudo, field: 'pseudo' });
      change.pseudo = pseudo;
      // Un admin d'office qui change de pseudo garde son rôle (la variable ne le reconnaîtrait plus)
      if (isAdminByEnv(account)) change.role = 'admin';
    }
    const progress = unlockProgressOf(account.progress, { allUnlocked: isAdmin(account) });
    if (body.avatar !== undefined) {
      const avatar = normalizeAvatar(body.avatar, null);
      if (!avatar || !isBaseAllowed(avatar, progress)) {
        return res.status(400).json({ error: avatar ? 'Ce personnage n’est pas encore débloqué.' : 'Avatar invalide.', field: 'avatar' });
      }
      change.avatar = avatar;
    }
    if (body.look !== undefined) {
      const checked = checkLook(body.look, account.look, progress);
      if (checked.error) return res.status(400).json({ error: checked.error, field: 'look' });
      change.look = current => checkLook(body.look, current.look, progress).look ?? current.look;
    }
    try {
      const next = await updateAccount(account.id, change, now());
      if (change.look) onLook(account.id);
      res.json({ account: toPublicAccount(next) });
    } catch (error) {
      if (error instanceof PseudoTakenError) return res.status(409).json({ error: MESSAGES.taken, field: 'pseudo' });
      throw error;
    }
  }

  /** La progression du compte : niveau, statistiques, succès, catalogue de l'avatar */
  async function progress(req, res) {
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    res.set('Cache-Control', 'no-store');
    res.json(toPublicProgress(account.progress, account.look, { allUnlocked: isAdmin(account) }));
  }

  /** Ouvre un paquet : trois pièces tirées par le serveur, enregistrées avec les éclats des doublons */
  async function openPack(req, res) {
    if (!readBody(req, res)) return;
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const allUnlocked = isAdmin(account);
    const result = await changeProgressOf(account.id, a => openPackFor(a.progress, { allUnlocked, rng }), now());
    if (!result) return res.status(401).json({ error: MESSAGES.signedOut });
    if (result.error) return res.status(409).json({ error: result.error });
    res.json({ pieces: result.pieces, progress: toPublicProgress(result.progress, result.account.look, { allUnlocked }) });
  }

  /** Échange des éclats contre une pièce choisie */
  async function buyPiece(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const allUnlocked = isAdmin(account);
    const result = await changeProgressOf(account.id, a => buyPieceFor(a.progress, body.slot, body.id, { allUnlocked }), now());
    if (!result) return res.status(401).json({ error: MESSAGES.signedOut });
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ progress: toPublicProgress(result.progress, result.account.look, { allUnlocked }) });
  }

  /** Les amis du compte (et le salon où chacun joue, s'il l'a ajouté aussi) et les demandes reçues */
  /** Invitations à jouer, en mémoire comme les salons : `invité` → Map(`invitant` → heure) */
  const invites = new Map();
  function invitersOf(accountId) {
    const received = invites.get(accountId);
    for (const [from, at] of received ?? []) if (now() - at > INVITE_TTL_MS) received.delete(from);
    if (received?.size === 0) invites.delete(accountId);
    return new Set(received?.keys());
  }

  async function friends(req, res) {
    // Relu toutes les 10 s par l'accueil : une seule lecture des comptes (une commande Redis)
    const token = sessionTokenFromCookie(req.get('cookie'));
    const { account, accounts } = token ? await readSession(token, now()) : {};
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    res.set('Cache-Control', 'no-store');
    res.json(friendsView(account, accounts, roomRepository.getAll(), invitersOf(account.id)));
  }

  /** Ajoute un ami par son pseudo (une demande tant qu'il ne l'a pas ajouté en retour) */
  async function addFriend(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const target = typeof body.pseudo === 'string' ? await findAccountByPseudo(body.pseudo) : null;
    const result = withFriend(account, target);
    if (result.error) return res.status(target ? 400 : 404).json({ error: result.error, field: 'pseudo' });
    const next = await updateAccount(account.id, { friends: result.friends }, now());
    const accounts = (await listAccounts(now())).map(entry => entry.account);
    res.json(friendsView(next, accounts, roomRepository.getAll()));
  }

  /** Coupe le lien des deux côtés : retirer un ami, annuler sa demande ou en refuser une */
  async function removeFriend(req, res) {
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const target = await findAccountByPseudo(String(req.params.pseudo ?? ''));
    const without = id => ({ friends: list => list.filter(other => other !== id) });
    if (target?.friends?.includes(account.id)) await updateAccount(target.id, without(account.id), now());
    const next = target ? await updateAccount(account.id, without(target.id), now()) : account;
    const accounts = (await listAccounts(now())).map(entry => entry.account);
    res.json(friendsView(next, accounts, roomRepository.getAll()));
  }

  /** Invite un ami à jouer : son accueil le lui dit dès que l'invitant est dans un salon */
  async function inviteFriend(req, res) {
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const target = await findAccountByPseudo(String(req.params.pseudo ?? ''));
    const mutual = target && (account.friends ?? []).includes(target.id) && (target.friends ?? []).includes(account.id);
    if (!mutual) return res.status(404).json({ error: 'Ce joueur n’est pas dans tes amis.' });
    if (!invites.has(target.id)) invites.set(target.id, new Map());
    invites.get(target.id).set(account.id, now());
    res.status(204).end();
  }

  /** Thèmes préférés et types de partie enregistrés du compte */
  async function prefs(req, res) {
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    res.set('Cache-Control', 'no-store');
    res.json(normalizePrefs(account.prefs));
  }

  /** Remplace les préférences entières (le client envoie toujours les deux listes) */
  async function savePrefs(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const { account } = await currentAccount(req);
    if (!account) return res.status(401).json({ error: MESSAGES.signedOut });
    const next = normalizePrefs(body);
    await updateAccount(account.id, { prefs: next }, now());
    res.json(next);
  }

  /** Une erreur inattendue devient un 500 lisible, jamais un crash */
  const safe = fn => (req, res) => fn(req, res).catch(error => {
    console.error('[compte]', error);
    if (!res.headersSent) res.status(500).json({ error: 'Erreur serveur.' });
  });

  return {
    signup: safe(signup), login: safe(login), logout: safe(logout), changePassword: safe(changePassword), removeMe: safe(removeMe), me: safe(me), update: safe(update),
    progress: safe(progress), openPack: safe(openPack), buyPiece: safe(buyPiece),
    friends: safe(friends), addFriend: safe(addFriend), removeFriend: safe(removeFriend), inviteFriend: safe(inviteFriend),
    prefs: safe(prefs), savePrefs: safe(savePrefs),
  };
}
