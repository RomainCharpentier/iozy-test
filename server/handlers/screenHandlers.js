/**
 * Écran de salon jumelé (N-03) : une télé ouvre `/ecran`, affiche un code de
 * 4 chiffres, l'hôte le tape dans son salon. L'écran n'est pas un joueur : il
 * reçoit ce qui est diffusé au salon, ne vote pas, ne répond pas. Sa coupure en
 * pleine partie met la partie en pause (F-05).
 */

import { getRoomState, isHost, pairScreen, verifyScreenToken } from '../domain/room.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { createCounter } from '../config/rateLimit.js';
import { broadcastRoomState, sendError } from './emit.js';
import { screenRepository } from '../infrastructure/screenRepository.js';
import { syncPlayerToGame, pauseGame, maybeStartQuestion } from './gameHandlers.js';
import { withPayload, safeTimerCallback, sendInvalidPayload, isValidRoomCode } from './validation.js';

const SCREEN_CODE_RE = /^\d{4}$/;
const SCREEN_TOKEN_MAX = 128;

// 10 000 codes possibles : sans frein, une télé qui attend se trouve en les essayant tous
const PAIR_FAILURES_MAX = 20;
const pairFailures = createCounter({ windowMs: 10 * 60_000 });

/** Sort un ancien écran du salon : prévenu, puis retiré du canal */
function releaseScreenSocket(io, roomCode, socketId, reason = 'unpaired') {
  if (!socketId) return;
  io.to(socketId).emit('screen:released', { roomCode, reason });
  io.sockets.sockets.get(socketId)?.leave(roomCode);
}

/**
 * Le salon va disparaître (plus aucun joueur) : sa télé est prévenue
 * (`screen:released`, `reason: 'room-closed'`) et revient à un code, au lieu de
 * rester sur un salon mort.
 */
export function releaseScreenOfClosedRoom(io, room) {
  if (!room?.screen?.connected) return;
  releaseScreenSocket(io, room.code, room.screen.socketId, 'room-closed');
  room.screen = null;
}

/**
 * Fait de `screenSocket` l'écran du salon : il rejoint le canal, reçoit l'état
 * (`screen:paired`) puis de quoi se resynchroniser si une partie est en cours.
 */
function attachScreen(io, room, screenSocket, token) {
  const roomCode = room.code;
  screenSocket.join(roomCode);
  roomRepository.update(roomCode, room);
  screenSocket.emit('screen:paired', { roomCode, screenToken: token, state: getRoomState(room) });
  syncPlayerToGame(screenSocket, room);
}

/** Un socket ne peut être l'écran que d'un salon : les autres le perdent */
function detachFromOtherRooms(io, socketId, keepRoomCode) {
  for (const other of roomRepository.getAll()) {
    if (other.code === keepRoomCode || other.screen?.socketId !== socketId) continue;
    other.screen = null;
    io.sockets.sockets.get(socketId)?.leave(other.code);
    roomRepository.update(other.code, other);
    broadcastRoomState(io, other.code, other);
    maybeStartQuestion(io, other.code, other);
  }
}

export function setupScreenHandlers(socket, io) {
  // L'écran demande un code de jumelage (un nouveau remplace le précédent)
  socket.on('screen:hello', withPayload(socket, 'screen:hello', () => {
    const { code, expiresAt } = screenRepository.issue(socket.id);
    socket.emit('screen:code', { code, expiresAt });
  }));

  // L'hôte jumelle l'écran dont il lit le code
  socket.on('screen:pair', withPayload(socket, 'screen:pair', ({ roomCode, code }) => {
    if (!isValidRoomCode(roomCode) || typeof code !== 'string' || !SCREEN_CODE_RE.test(code)) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte jumelle un écran');
      return;
    }
    const from = socket.data?.ip ?? socket.id;
    if (pairFailures.hit(from) > PAIR_FAILURES_MAX) {
      sendError(socket, 'SCREEN_CODE_INVALID', 'Trop d’essais. Réessaie dans quelques minutes.');
      return;
    }
    const screenSocketId = screenRepository.take(code);
    const screenSocket = screenSocketId ? io.sockets.sockets.get(screenSocketId) : null;
    if (!screenSocket) {
      sendError(socket, 'SCREEN_CODE_INVALID', 'Code inconnu ou expiré : regarde celui affiché sur l’écran.');
      return;
    }

    pairFailures.undo(from);

    const { token, previousSocketId } = pairScreen(room, screenSocketId);
    if (previousSocketId && previousSocketId !== screenSocketId) {
      releaseScreenSocket(io, roomCode, previousSocketId);
    }
    detachFromOtherRooms(io, screenSocketId, roomCode);
    attachScreen(io, room, screenSocket, token);
    socket.emit('screen:paired-ok', { roomCode });
    broadcastRoomState(io, roomCode, room);
    // La question en cours attend désormais aussi cet écran (ou part si tout le monde est prêt)
    maybeStartQuestion(io, roomCode, room);
  }));

  // Reconnexion réseau de l'écran : son jeton le fait redevenir l'écran du salon.
  // Une partie en pause le reste : seul l'hôte la reprend.
  socket.on('screen:rejoin', withPayload(socket, 'screen:rejoin', ({ roomCode, screenToken }) => {
    if (!isValidRoomCode(roomCode) || typeof screenToken !== 'string' || screenToken.length === 0 || screenToken.length > SCREEN_TOKEN_MAX) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room || !verifyScreenToken(room, screenToken)) {
      sendError(socket, 'SCREEN_TOKEN_INVALID', 'Cet écran n’est plus jumelé à ce salon.');
      return;
    }
    const previousSocketId = room.screen.socketId;
    if (previousSocketId && previousSocketId !== socket.id && room.screen.connected) {
      releaseScreenSocket(io, roomCode, previousSocketId);
    }
    screenRepository.release(socket.id);
    room.screen.socketId = socket.id;
    room.screen.connected = true;
    room.updatedAt = Date.now();
    detachFromOtherRooms(io, socket.id, roomCode);
    attachScreen(io, room, socket, room.screen.token);
    broadcastRoomState(io, roomCode, room);
  }));

  // L'hôte retire l'écran (aussi pendant une pause « écran perdu », pour continuer sans)
  socket.on('screen:unpair', withPayload(socket, 'screen:unpair', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte retire l’écran');
      return;
    }
    if (!room.screen) return;
    if (room.screen.connected) releaseScreenSocket(io, roomCode, room.screen.socketId);
    room.screen = null;
    room.updatedAt = Date.now();
    roomRepository.update(roomCode, room);
    broadcastRoomState(io, roomCode, room);
    // La salle n'attend plus l'écran pour partir
    maybeStartQuestion(io, roomCode, room);
  }));

  socket.on('disconnect', safeTimerCallback('disconnect', () => {
    screenRepository.release(socket.id);
    for (const room of roomRepository.getAll()) {
      if (room.screen?.socketId !== socket.id || !room.screen.connected) continue;
      room.screen.connected = false;
      room.updatedAt = Date.now();
      roomRepository.update(room.code, room);
      // Écran perdu en pleine partie : pause immédiate (F-05), qui diffuse aussi room:state
      if (room.gameState === 'playing' && room.game && pauseGame(io, room.code, room, 'screen-lost')) continue;
      broadcastRoomState(io, room.code, room);
    }
  }));
}
