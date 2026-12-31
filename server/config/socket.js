/**
 * Configuration de Socket.io
 */

import { Server } from 'socket.io';
import { clientIp, createCounter } from './rateLimit.js';

/** Messages d'une connexion en 10 s : au-delà ils sont ignorés, bien au-delà elle est coupée */
const EVENTS_MAX = 200;
const EVENTS_CUT = 1000;
/** Connexions par adresse et par minute (une salle entière partage la même box) */
const CONNECTIONS_MAX = 120;

/** @param basePath le préfixe du serveur ('' ou '/test') : le socket écoute sous `<préfixe>/socket.io` */
export function createSocketServer(httpServer, { basePath = '' } = {}) {
  // Configuration CORS pour production et développement
  const allowedOrigins = process.env.NODE_ENV === 'production'
    ? (process.env.FRONTEND_URL 
        ? [process.env.FRONTEND_URL] 
        : false) // En production, l'URL du frontend, sinon même origine seulement (comme l'API)
    : ['http://localhost:5173', 'http://localhost:3000'];

  const io = new Server(httpServer, {
    path: `${basePath}/socket.io`,
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true
    },
    // Configuration pour améliorer la fiabilité
    pingTimeout: 60000, // 60 secondes avant de considérer la connexion comme morte
    pingInterval: 25000, // Envoyer un ping toutes les 25 secondes
    transports: ['websocket', 'polling'], // Fallback sur polling si websocket échoue
    // Le plus gros message du client (réglages du salon) tient en quelques ko
    maxHttpBufferSize: 64 * 1024,
    // Gestion des reconnexions
    connectionStateRecovery: {
      // Sauvegarder l'état pour la reconnexion
      maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
      skipMiddlewares: true,
    }
  });

  const connections = createCounter({ windowMs: 60_000 });
  io.use((socket, next) => {
    const { headers, address } = socket.handshake;
    socket.data.ip = clientIp(headers, address);
    next(connections.hit(socket.data.ip) > CONNECTIONS_MAX ? new Error('Trop de connexions') : undefined);
  });

  const events = createCounter({ windowMs: 10_000 });
  io.on('connection', socket => {
    socket.use((packet, next) => {
      const count = events.hit(socket.id);
      if (count <= EVENTS_MAX) return next();
      if (count > EVENTS_CUT) socket.disconnect(true);
    });
  });

  // Logger les connexions/déconnexions pour le débogage
  io.on('connection', (socket) => {
    console.log(`[Socket] Client connecté: ${socket.id}`);
    
    socket.on('disconnect', (reason) => {
      console.log(`[Socket] Client déconnecté: ${socket.id}, raison: ${reason}`);
    });
    
    socket.on('error', (error) => {
      console.error(`[Socket] Erreur pour ${socket.id}:`, error);
    });
  });

  return io;
}





