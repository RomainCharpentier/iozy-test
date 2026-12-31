/**
 * Envois Socket.IO communs aux handlers du salon, de la partie et de l'écran
 */
import { getRoomState } from '../domain/room.js';

/**
 * Envoie l'état de la room à tous les clients, sans la liste des extraits : `game:start` et
 * `game:next` la donnent, et l'état envoyé à un seul joueur (arrivée, retour) la garde.
 */
export function broadcastRoomState(io, roomCode, room) {
  if (!room) return;
  const { questions: _questions, ...state } = getRoomState(room);
  io.to(roomCode).emit('room:state', state);
}

/** Envoie une erreur standardisée */
export function sendError(socket, code, message) {
  socket.emit('error', { code, message });
}
