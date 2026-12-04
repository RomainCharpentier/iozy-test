/**
 * Configuration du serveur Express
 */

import path from 'path';
import express from 'express';
import cors from 'cors';
import { getAllQuestions, createQuestion, updateQuestion, removeQuestion, updateAllQuestions } from '../handlers/questionHandlers.js';
import { getAllCategories, createCategory, updateCategoryHandler, removeCategory } from '../handlers/categoryHandlers.js';
import { getPlaylistVideos, getVideoDuration } from '../handlers/youtubeHandlers.js';
import { getProfileHandler, createOrUpdateProfileHandler, deleteProfileHandler } from '../handlers/profileHandlers.js';
import { createWriteGuard } from './writeGuard.js';
import { createSuggestHandlers } from '../handlers/suggestHandlers.js';
import { getBankSummary, getBankSuggestions, getBankDifficulty } from '../handlers/bankHandlers.js';
import { createEveningHandlers } from '../handlers/eveningHandlers.js';
import { createAccountHandlers } from '../handlers/accountHandlers.js';
import { createAdminHandlers } from '../handlers/adminHandlers.js';
import { getReview, removeReviewItem } from '../handlers/reviewHandlers.js';
import { getTrash, restoreTrashItem, deleteTrashItem } from '../handlers/trashHandlers.js';
import { listPacks, getPack, createPackHandler, updatePackHandler, deletePackHandler } from '../handlers/packHandlers.js';
import { createLinkHandlers } from '../handlers/linkHandlers.js';
import { appVersion } from './version.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { getRoomPreview, listPublicRooms, normalizeRoomCodeInput } from '../domain/room.js';
import { isValidRoomCode } from '../handlers/validation.js';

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
 */
export function createExpressApp({
  basePath = '',
  staticDir = null,
  writeGuard = createWriteGuard(),
  suggestHandlers = createSuggestHandlers(),
  linkHandlers = createLinkHandlers(),
  eveningHandlers = createEveningHandlers(),
  accountHandlers = createAccountHandlers({ basePath }),
  adminHandlers = createAdminHandlers(),
} = {}) {
  const app = express();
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

  app.use(cors(corsOptions));
  app.use(express.json());

  // Les routes API, montées sous le préfixe : le front les appelle en relatif.
  const api = express.Router();
  api.get('/health', (req, res) => {
    res.json({ status: 'ok', ...appVersion() });
  });

  // La banque entière (avec les réponses) : réservée à qui peut l'éditer (F-02).
  // Le jeu ne lit que les routes publiques /bank/*.
  api.get('/questions', writeGuard, getAllQuestions);
  api.post('/questions', writeGuard, createQuestion);
  api.put('/questions/:id', writeGuard, updateQuestion);
  api.delete('/questions/:id', writeGuard, removeQuestion);
  api.put('/questions', writeGuard, updateAllQuestions);

  // « À vérifier » : écritures acceptées par un hôte en soirée (A-02), pour l'éditeur
  api.get('/review', writeGuard, getReview);
  api.delete('/review/:id', writeGuard, removeReviewItem);

  // Corbeille des extraits (A-09.3) : DELETE /questions/:id sans ?category y met l'extrait
  api.get('/trash', writeGuard, getTrash);
  api.post('/trash/:id/restore', writeGuard, restoreTrashItem);
  api.delete('/trash/:id', writeGuard, deleteTrashItem);

  // Packs (N-01) : la liste est publique (nombres et thèmes), le reste réservé
  api.get('/packs', listPacks);
  api.get('/packs/:id', writeGuard, getPack);
  api.post('/packs', writeGuard, createPackHandler);
  api.put('/packs/:id', writeGuard, updatePackHandler);
  api.delete('/packs/:id', writeGuard, deletePackHandler);

  // Contrôle des liens (A-08)
  api.get('/links', writeGuard, linkHandlers.list);
  api.post('/links/check', writeGuard, linkHandlers.check);
  api.delete('/links/:key', writeGuard, linkHandlers.remove);

  // Ce que le jeu peut lire sans voir une réponse
  api.get('/bank/summary', getBankSummary);
  api.get('/bank/suggestions', getBankSuggestions);
  // Difficulté des extraits (D-02) : pour l'éditeur
  api.get('/bank/difficulty', writeGuard, getBankDifficulty);

  // Comptes du jeu : un compte par app, session dans un cookie HttpOnly
  api.post('/account/signup', accountHandlers.signup);
  api.post('/account/login', accountHandlers.login);
  api.post('/account/logout', accountHandlers.logout);
  api.get('/account/me', accountHandlers.me);
  api.patch('/account/me', accountHandlers.update);
  api.get('/account/progress', accountHandlers.progress);
  api.get('/account/character-catalog', accountHandlers.characterCatalog);

  // Gestion des joueurs : comptes admin seulement (adminHandlers vérifie la session)
  api.get('/admin/accounts', adminHandlers.list);
  api.patch('/admin/accounts/:id', adminHandlers.update);
  api.post('/admin/accounts/:id/password', adminHandlers.setPassword);
  api.post('/admin/accounts/:id/logout', adminHandlers.logoutEverywhere);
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

  // Catégories
  api.get('/categories', getAllCategories);
  api.post('/categories', writeGuard, createCategory);
  api.put('/categories/:id', writeGuard, updateCategoryHandler);
  api.delete('/categories/:id', writeGuard, removeCategory);

  // YouTube
  api.get('/youtube/playlist/:playlistId', getPlaylistVideos);
  api.get('/youtube/duration/:videoId', getVideoDuration);

  // Aide au nommage (éditeur) : gardée comme une écriture, l'IA peut coûter
  api.get('/suggest/status', suggestHandlers.status);
  api.post('/suggest', writeGuard, suggestHandlers.suggest);
  // Import en lot (A-10) : les vidéos d'une playlist, l'une après l'autre
  if (suggestHandlers.suggestBatch) api.post('/suggest/batch', writeGuard, suggestHandlers.suggestBatch);

  // Profils
  api.get('/profile/:playerId', getProfileHandler);
  api.post('/profile', createOrUpdateProfileHandler);
  api.delete('/profile/:playerId', deleteProfileHandler);

  app.use(`${basePath}/api`, api);

  // Le front construit : les fichiers, puis index.html pour toute autre route
  // de l'app (React Router prend le relais). Vite a construit ces fichiers
  // avec le même préfixe (vite.config.ts, `base`).
  if (staticDir) {
    const mount = basePath || '/';
    app.use(mount, express.static(staticDir));
    app.use(mount, (req, res) => res.sendFile(path.resolve(staticDir, 'index.html')));
  }

  return app;
}







