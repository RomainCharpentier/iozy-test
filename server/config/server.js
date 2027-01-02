/**
 * Configuration du serveur Express
 */

import { readFileSync } from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { getAllQuestions, createQuestion, updateQuestion, removeQuestion, updateAllQuestions } from '../handlers/questionHandlers.js';
import { getAllCategories, createCategory, updateCategoryHandler, removeCategory } from '../handlers/categoryHandlers.js';
import { getPlaylistVideos, getVideoDuration } from '../handlers/youtubeHandlers.js';
import { createWriteGuard } from './writeGuard.js';
import { clientIp, createCounter } from './rateLimit.js';
import { createSuggestHandlers } from '../handlers/suggestHandlers.js';
import { getBankSummary, getBankSuggestions, getBankDifficulty, getLibrary } from '../handlers/bankHandlers.js';
import { refreshRoomAccount } from '../handlers/roomHandlers.js';
import { createEveningHandlers } from '../handlers/eveningHandlers.js';
import { accountOfRequest, createAccountHandlers } from '../handlers/accountHandlers.js';
import { findAccountById } from '../infrastructure/accountRepository.js';
import { loadEvenings } from '../infrastructure/eveningRepository.js';
import { toPlayerCard, versusOf } from '../domain/playerCard.js';
import { createAdminHandlers } from '../handlers/adminHandlers.js';
import { getTrash, restoreTrashItem, deleteTrashItem } from '../handlers/trashHandlers.js';
import {
  acceptProposal, createProposal, getMyProposals, getProposals, refuseProposal, removeMyProposal,
} from '../handlers/proposalHandlers.js';
import { createLinkHandlers } from '../handlers/linkHandlers.js';
import { createSkinHandlers } from '../handlers/skinHandlers.js';
import { appVersion } from './version.js';
import { storageKind } from '../infrastructure/storage.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { getRoomPreview, listPublicRooms, normalizeRoomCodeInput } from '../domain/room.js';
import { isValidRoomCode } from '../handlers/validation.js';

/** Requêtes d'API par adresse et par minute : large, une salle entière partage la même box */
const API_MAX_PER_MINUTE = 1200;

/** Seuls nos scripts et le lecteur YouTube s'exécutent ; l'app ne s'affiche pas dans un autre site */
const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "script-src 'self' https://www.youtube.com https://s.ytimg.com; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
  // Sans effet en http (dev, réseau local)
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  // YouTube refuse de lire une vidéo sans savoir quel site la montre : l'origine reste envoyée
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

/**
 * @param basePath  le préfixe sous lequel tout est servi : '' à la racine,
 *                  '/test' quand IozyTest vit à côté d'IozyCore (voir index.js)
 * @param staticDir le front construit à servir par ce serveur (image Docker) ;
 *                  null en dev, où Vite sert le front
 * @param writeGuard le middleware qui garde les écritures de la banque de
 *                  questions (injectable en test)
 * @param suggestHandlers l'aide au nommage des réponses (injectable en test)
 * @param linkHandlers   le contrôle des liens (injectable en test : jamais YouTube)
 * @param eveningHandlers les soirées enregistrées (injectable en test : compte simulé)
 * @param accountHandlers les comptes du jeu (injectable en test : horloge)
 * @param adminHandlers   la gestion des joueurs, pour les admins (injectable en test)
 * @param skinHandlers    les skins de l'atelier (injectable en test : dossier temporaire)
 */
export function createExpressApp({
  basePath = '',
  staticDir = null,
  writeGuard = createWriteGuard(),
  suggestHandlers = createSuggestHandlers(),
  linkHandlers = createLinkHandlers(),
  eveningHandlers = createEveningHandlers(),
  accountHandlers = createAccountHandlers({ basePath, onLook: refreshRoomAccount }),
  adminHandlers = createAdminHandlers(),
  skinHandlers = createSkinHandlers(),
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Derrière le nginx du NAS (réseau Docker privé) : la vraie adresse du joueur et le
  // HTTPS d'origine, pour le frein aux connexions et le cookie Secure
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');

  // Configuration CORS pour production et développement
  const corsOptions = process.env.NODE_ENV === 'production'
    ? {
        // L'URL du frontend si elle est donnée ; sinon même origine seulement :
        // avec les cookies, accepter toute origine laisserait un autre site
        // écrire dans la banque de questions au nom d'un compte connecté.
        origin: process.env.FRONTEND_URL || false,
        credentials: true
      }
    : {
        origin: true, // En développement, accepter toutes les origines
        credentials: true
      };

  app.use((req, res, next) => {
    res.set(SECURITY_HEADERS);
    next();
  });
  app.use(cors(corsOptions));
  // Avant toute lecture de corps ou de compte ; /health reste libre pour l'hébergeur
  const requests = createCounter({ windowMs: 60_000 });
  app.use(`${basePath}/api`, (req, res, next) => {
    if (req.path === '/health' || requests.hit(clientIp(req.headers, req.ip)) <= API_MAX_PER_MINUTE) return next();
    res.set('Retry-After', '60').status(429).json({ error: 'Trop de requêtes. Réessaie dans une minute.' });
  });
  // Un skin de l'atelier arrive avec ses neuf images (data URL) : une limite à lui, lue après la
  // garde (un inconnu n'envoie pas 24 Mo à analyser) et avant l'analyseur de toutes les routes
  // Atelier des skins : admins seulement, la garde avant la lecture du corps (24 Mo d'images)
  app.post(`${basePath}/api/skins`, skinHandlers.requireAdmin, express.json({ limit: '24mb' }), skinHandlers.save);
  app.use(express.json());
  // Les images des skins de l'atelier : une révision n'est jamais réécrite, cache long
  app.get(`${basePath}/api/skins/files/:avatar/:outfit/:rev/:file`, skinHandlers.image);
  // Lu avant d'écouter (index.js) : le registre des skins, attendu par la lecture des comptes
  app.locals.ready = skinHandlers.ready;

  // Les routes API, montées sous le préfixe : le front les appelle en relatif.
  const api = express.Router();
  api.get('/health', (req, res) => {
    res.json({ status: 'ok', ...appVersion(), storage: storageKind() });
  });

  // La banque entière (avec les réponses) : réservée à qui peut l'éditer (F-02).
  // Le jeu ne lit que les routes publiques /bank/*.
  api.get('/questions', writeGuard, getAllQuestions);
  api.post('/questions', writeGuard, createQuestion);
  api.put('/questions/:id', writeGuard, updateQuestion);
  api.delete('/questions/:id', writeGuard, removeQuestion);
  api.put('/questions', writeGuard, updateAllQuestions);

  // Corbeille des extraits (A-09.3) : DELETE /questions/:id sans ?category y met l'extrait
  api.get('/trash', writeGuard, getTrash);
  api.post('/trash/:id/restore', writeGuard, restoreTrashItem);
  api.delete('/trash/:id', writeGuard, deleteTrashItem);


  // Contrôle des liens (A-08)
  api.get('/links', writeGuard, linkHandlers.list);
  api.post('/links/check', writeGuard, linkHandlers.check);
  api.delete('/links/:key', writeGuard, linkHandlers.remove);

  // Ce que le jeu peut lire sans voir une réponse
  api.get('/bank/summary', getBankSummary);
  api.get('/bank/suggestions', getBankSuggestions);
  api.get('/library', getLibrary);
  // Difficulté des extraits (D-02) : pour l'éditeur
  api.get('/bank/difficulty', writeGuard, getBankDifficulty);

  // Sons proposés par les joueurs : `mine` pour un compte, le reste pour l'éditeur
  api.get('/proposals/mine', getMyProposals);
  api.post('/proposals/mine', createProposal);
  api.delete('/proposals/mine/:id', removeMyProposal);
  api.get('/proposals', writeGuard, getProposals);
  api.post('/proposals/:id/accept', writeGuard, acceptProposal);
  api.post('/proposals/:id/refuse', writeGuard, refuseProposal);

  // Comptes du jeu : un compte par app, session dans un cookie HttpOnly
  api.post('/account/signup', accountHandlers.signup);
  api.post('/account/login', accountHandlers.login);
  api.post('/account/logout', accountHandlers.logout);
  api.post('/account/password', accountHandlers.changePassword);
  api.post('/account/delete', accountHandlers.removeMe);
  api.get('/account/me', accountHandlers.me);
  api.patch('/account/me', accountHandlers.update);
  api.get('/account/progress', accountHandlers.progress);
  api.post('/account/packs/open', accountHandlers.openPack);
  api.post('/account/pieces/buy', accountHandlers.buyPiece);
  api.get('/account/friends', accountHandlers.friends);
  api.post('/account/friends', accountHandlers.addFriend);
  api.delete('/account/friends/:pseudo', accountHandlers.removeFriend);
  api.post('/account/friends/:pseudo/invite', accountHandlers.inviteFriend);
  api.get('/account/prefs', accountHandlers.prefs);
  api.put('/account/prefs', accountHandlers.savePrefs);

  // Gestion des joueurs : comptes admin seulement (adminHandlers vérifie la session)
  api.get('/admin/accounts', adminHandlers.list);
  api.patch('/admin/accounts/:id', adminHandlers.update);
  api.post('/admin/accounts/:id/password', adminHandlers.setPassword);
  api.post('/admin/accounts/:id/logout', adminHandlers.logoutEverywhere);
  api.post('/admin/accounts/:id/packs', adminHandlers.givePack);
  api.post('/admin/accounts/:id/ban', adminHandlers.ban);
  api.delete('/admin/accounts/:id/ban', adminHandlers.unban);
  api.delete('/admin/accounts/:id', adminHandlers.remove);

  // Soirées enregistrées (N-02) : données des joueurs, protégées par leur secret
  // d'appareil, leur compte ou l'uuid de la soirée ; jamais par writeGuard
  api.post('/evenings/mine', eveningHandlers.mine);
  api.post('/evenings/erase', eveningHandlers.erase);
  api.get('/evenings/:id', eveningHandlers.get);
  api.patch('/evenings/:id', eveningHandlers.rename);

  // L'éditeur est-il ouvert à cette requête ? (A-12 : la navigation le cache sinon)
  api.get('/editor/status', async (req, res) => {
    const canEdit = typeof writeGuard.canEdit === 'function' ? await writeGuard.canEdit(req) : false;
    res.json({ canEdit });
  });

  // Les salons publics (accueil) : jamais un salon privé, jamais un identifiant
  api.get('/rooms/public', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ rooms: listPublicRooms(roomRepository.getAll()) });
  });

  // La page d'invitation (UX-01) : qui invite, qui est là, où en est la partie.
  // Rien de secret : ce que voit déjà quiconque est dans le salon.
  api.get('/rooms/:code', (req, res) => {
    const code = normalizeRoomCodeInput(req.params.code);
    const room = isValidRoomCode(code) ? roomRepository.get(code) : null;
    if (!room) {
      res.status(404).json({ error: 'Aucun salon avec ce code.' });
      return;
    }
    res.json(getRoomPreview(room));
  });

  // La carte d'un joueur du salon (profil-simple) : niveau, chiffres, thèmes forts, succès,
  // et le score face à qui regarde (cookie). Un invité sans compte n'en a pas.
  api.get('/rooms/:code/players/:playerId/card', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const code = normalizeRoomCodeInput(req.params.code);
    const room = isValidRoomCode(code) ? roomRepository.get(code) : null;
    const player = room?.players.find(p => p.id === req.params.playerId);
    if (!player?.accountId) {
      res.status(404).json({ error: 'Pas de carte pour ce joueur.' });
      return;
    }
    try {
      const account = await findAccountById(player.accountId);
      if (!account) {
        res.status(404).json({ error: 'Pas de carte pour ce joueur.' });
        return;
      }
      const viewer = await accountOfRequest(req);
      const versus = viewer ? versusOf(await loadEvenings(), viewer.id, account.id) : null;
      res.json(toPlayerCard(player, account, versus));
    } catch (error) {
      console.error('[carte] Lecture impossible', error);
      res.status(500).json({ error: 'Carte illisible pour le moment.' });
    }
  });

  // Catégories
  api.get('/categories', getAllCategories);
  api.post('/categories', writeGuard, createCategory);
  api.put('/categories/:id', writeGuard, updateCategoryHandler);
  api.delete('/categories/:id', writeGuard, removeCategory);

  // YouTube : l'éditeur seul s'en sert, et chaque appel sort du serveur
  api.get('/youtube/playlist/:playlistId', writeGuard, getPlaylistVideos);
  api.get('/youtube/duration/:videoId', writeGuard, getVideoDuration);

  // Aide au nommage (éditeur) : gardée comme une écriture, l'IA peut coûter
  api.get('/suggest/status', suggestHandlers.status);
  api.post('/suggest', writeGuard, suggestHandlers.suggest);
  // Import en lot (A-10) : les vidéos d'une playlist, l'une après l'autre
  if (suggestHandlers.suggestBatch) api.post('/suggest/batch', writeGuard, suggestHandlers.suggestBatch);

  // Skins de l'atelier : la liste est publique (les manifestes des joueurs), le retrait réservé
  // (l'envoi est plus haut, avant l'analyseur JSON)
  api.get('/skins', skinHandlers.list);
  api.delete('/skins/:avatar/:outfit', skinHandlers.requireAdmin, skinHandlers.remove);
  api.patch('/skins/:avatar/:outfit', skinHandlers.requireAdmin, skinHandlers.update);
  api.post('/skins/chroma', skinHandlers.requireAdmin, skinHandlers.saveChroma);
  api.post('/skins/outfit', skinHandlers.requireAdmin, skinHandlers.writeOutfit);

  app.use(`${basePath}/api`, api);

  // Le front construit : les fichiers, puis index.html pour toute autre route
  // de l'app (React Router prend le relais). Vite a construit ces fichiers
  // avec le même préfixe (vite.config.ts, `base`).
  if (staticDir) {
    const mount = basePath || '/';
    // Le commit dans la page : gardée par un navigateur après une mise en ligne, elle se sait en retard
    const page = readFileSync(path.join(staticDir, 'index.html'), 'utf8')
      .replace('</title>', `</title><meta name="iozytest-commit" content="${appVersion().commit ?? ''}">`);
    // `assets/` : une empreinte dans chaque nom, donc jamais modifié. Un nom disparu (onglet
    // ouvert avant une mise en ligne) est un 404, pas la page de l'app en guise de script.
    app.use(
      `${basePath}/assets`,
      express.static(path.join(staticDir, 'assets'), { immutable: true, maxAge: '1y' }),
      (req, res) => res.sendStatus(404)
    );
    // Dessins sans empreinte : montrés du cache tout de suite, relus derrière pour la visite suivante
    for (const dir of ['avatars', 'decors']) {
      app.use(
        `${basePath}/${dir}`,
        express.static(path.join(staticDir, dir), {
          cacheControl: false,
          setHeaders: res => res.set('Cache-Control', 'public, max-age=0, stale-while-revalidate=2592000'),
        })
      );
    }
    app.use(mount, express.static(staticDir, { index: false }));
    app.use(mount, (req, res) => {
      // Une adresse d'API inconnue répond 404 en JSON, jamais la page de l'app
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Adresse d’API inconnue.' });
      }
      res.set('Cache-Control', 'public, max-age=0').type('html').send(page);
    });
  }

  // Corps illisible, trop gros, adresse mal codée… : en JSON, sans détail interne
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    if (status === 500) console.error('[http]', error);
    res.status(status).json({ error: status === 500 ? 'Erreur serveur.' : 'Requête invalide.' });
  });

  return app;
}







