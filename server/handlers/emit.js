/**
 * Envois Socket.IO communs aux handlers du salon, de la partie et de l'écran
 */
import { getRoomState } from '../domain/room.js';

/** Envoie l'état de la room à tous les clients */
export function broadcastRoomState(io, roomCode, room) {
  const state = getRoomState(room);
  if (state) io.to(roomCode).emit('room:state', state);
}

/** Envoie une erreur standardisée */
export function sendError(socket, code, message) {
  socket.emit('error', { code, message });
}
