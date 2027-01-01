/**
 * Point d'entrée du serveur
 */

import { createServer } from 'http';
import { createExpressApp } from './config/server.js';
import { createSocketServer } from './config/socket.js';
import { setupRoomHandlers } from './handlers/roomHandlers.js';
import { setupGameHandlers } from './handlers/gameHandlers.js';
import { setupScreenHandlers } from './handlers/screenHandlers.js';
import { startLinkChecks } from './infrastructure/linkCheckRunner.js';
import { loadVersion } from './config/version.js';
import { syncShippedQuestions } from './infrastructure/questionRepository.js';
import { loadCategories } from './infrastructure/categoryRepository.js';
import { flushMemoryWrites } from './handlers/eveningRecorder.js';

// Une promesse oubliée ne doit pas couper toutes les parties en cours
process.on('unhandledRejection', error => console.error('[serveur] Promesse rejetée', error));

/** '' pour la racine ; sinon un seul `/` devant, aucun derrière : `test`, `/test/` et `/test` valent `/test`. */
function normaliserPrefixe(valeur) {
    const sans = (valeur || '').trim().replace(/^\/+|\/+$/g, '');
    return sans ? `/${sans}` : '';
}

// Le préfixe sous lequel tout est servi : vide à la racine (dev, Vercel avec
// un serveur à part), `/test` quand IozyTest vit à côté d'IozyCore derrière le
// même nginx. Le front est construit avec la même valeur (vite.config.ts).
const basePath = normaliserPrefixe(process.env.IOZYTEST_BASE_PATH);
// Le dossier du front construit, servi par ce serveur (image Docker) ; absent
// en dev, où Vite sert le front.
const staticDir = process.env.IOZYTEST_STATIC_DIR || null;

// Le numéro de version, sans attendre GitHub : /api/health le donne dès qu'il est connu
loadVersion();

// Créer l'application Express
const app = createExpressApp({ basePath, staticDir });
await app.locals.ready;
// Un échec n'empêche pas de jouer : la banque en ligne reste telle quelle, réessai au prochain démarrage
await syncShippedQuestions().catch(error => console.error('Banque livrée non fusionnée :', error.message));
// Les groupes des thèmes, d'où vient leur genre, sont connus avant la première partie
await loadCategories().catch(error => console.error('Thèmes illisibles :', error.message));
const httpServer = createServer(app);

// Créer le serveur Socket.io
const io = createSocketServer(httpServer, { basePath });

io.on('connection', (socket) => {
    setupRoomHandlers(socket, io);
    setupGameHandlers(socket, io);
    setupScreenHandlers(socket, io);
});

// Démarrer le serveur
const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur le port ${PORT}${basePath ? ` sous ${basePath}` : ''}`);
    console.log(`📡 Socket.io prêt pour les connexions`);
});

// Contrôle des liens YouTube (A-08) : LINK_CHECK_INTERVAL_HOURS (24 ; 0 = coupé)
startLinkChecks();

// Mise en ligne ou redémarrage : l'hébergeur prévient, puis tue 30 s après. Les requêtes en cours
// finissent, et les parties qui viennent de se terminer s'enregistrent.
async function stop() {
    setTimeout(() => process.exit(1), 25_000).unref();
    await io.close();
    await flushMemoryWrites();
    process.exit(0);
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
