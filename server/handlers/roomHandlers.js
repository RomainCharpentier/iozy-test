/**
 * Gestionnaires d'événements Socket.io pour les salons
 */

import { 
  generateRoomCode, 
  createRoom, 
  isHost, 
  isWaiting, 
  isPlaying,
  addPlayer,
  removePlayer, 
  updatePlayerName, 
  transferHost, 
  canDeleteRoom,
  markPlayerDisconnected,
  reconnectPlayer,
  findPlayerBySocketId,
  findPlayer,
  freeName,
  getRoomState,
  issueSessionToken,
  verifySessionToken,
  DEFAULT_AVATAR,
  refreshAnimators,
  kickPlayer,
  isKicked,
  isRoomFull,
  isValidMaxPlayers,
  normalizeRoomCodeInput
} from '../domain/room.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { createCounter } from '../config/rateLimit.js';
import { broadcastRoomState, sendError } from './emit.js';
import { maybeStartQuestion, maybeEndGuessPhase, syncPlayerToGame } from './gameHandlers.js';
import { releaseScreenOfClosedRoom } from './screenHandlers.js';
import { normalizeRules, CLASSIC_RULES } from '../domain/round.js';
import {
  withPayload,
  safeTimerCallback,
  sendInvalidPayload,
  isValidRoomCode,
  isValidPlayerId,
  isValidCategories,
  normalizePlayerName,
  normalizeAvatar,
  normalizeTimeLimit,
  normalizeQuestionCount
} from './validation.js';

/** Le temps d'une danse (`DANCE_MS` du front) */
const DANCE_COOLDOWN_MS = 1600;
import { normalizeCategoryList } from '../domain/bank.js';
import { isValidDifficulty } from '../domain/difficulty.js';
import { isOptionalDeviceSecret, deviceKeyOf, accountKeyOf } from '../domain/identity.js';
import { SESSION_COOKIE } from '../domain/account.js';
import { lookupAccount } from './accountHandlers.js';
import { emptyProgress, isBaseAllowed, isGatedBase, levelOf } from '../domain/progress.js';
import { assignTeams, isValidTeamCount, resetTeamScores, setPlayerTeam, TEAM_IDS } from '../domain/teams.js';

/**
 * Délai avant de retirer un joueur déconnecté : 20 s au salon, 60 s en partie (un téléphone
 * qui se verrouille le temps d'un extrait garde sa place et son score). Réglable pour les
 * tests par `IOZYTEST_GRACE_MS` et `IOZYTEST_GAME_GRACE_MS`.
 * Dernier présent au salon : 5 min (`IOZYTEST_ALONE_GRACE_MS`). Il ne fait attendre personne,
 * et l'hôte qui change d'app pour envoyer son lien perdait le salon.
 */
const LOBBY_GRACE_MS = Number(process.env.IOZYTEST_GRACE_MS ?? 20_000);
const GAME_GRACE_MS = Number(process.env.IOZYTEST_GAME_GRACE_MS ?? 60_000);
const ALONE_GRACE_MS = Number(process.env.IOZYTEST_ALONE_GRACE_MS ?? 300_000);
function graceMsFor(room) {
  if (room.gameState === 'playing') return GAME_GRACE_MS;
  return room.players.some(p => p.connected) ? LOBBY_GRACE_MS : ALONE_GRACE_MS;
}

/** Retire un joueur déconnecté s'il n'est pas revenu à la fin du délai */
function startGrace(io, room, playerId, graceMs = graceMsFor(room)) {
  const roomCode = room.code;
  // `room.questions` est refait à chaque partie : il dit si c'est encore la même
  const questions = room.gameState === 'playing' ? room.questions : null;
  roomRepository.startGracePeriod(roomCode, playerId, safeTimerCallback('grace', () => {
    const currentRoom = roomRepository.get(roomCode);
    const absent = currentRoom && findPlayer(currentRoom, playerId);
    if (!absent || absent.connected) return;

    // Celui qui l'attendait est reparti : plus personne à faire attendre, donc le délai long
    const patience = graceMsFor(currentRoom);
    if (graceMs < patience && !currentRoom.players.some(p => p.connected)) {
      startGrace(io, currentRoom, playerId, patience);
      return;
    }

    // Téléphone verrouillé en pleine partie : place et score attendent jusqu'à la fin,
    // tant qu'il reste quelqu'un ; seul le rôle d'hôte passe à un autre
    const sameGame = questions && currentRoom.gameState === 'playing' && currentRoom.questions === questions;
    if (sameGame && currentRoom.players.some(p => p.connected)) {
      if (currentRoom.hostPlayerId === playerId) {
        transferHost(currentRoom);
        broadcastRoomState(io, roomCode, currentRoom);
      }
      startGrace(io, currentRoom, playerId);
      return;
    }

    removePlayer(currentRoom, playerId);
    if (currentRoom.hostPlayerId === playerId && currentRoom.players.length > 0) {
      transferHost(currentRoom);
    }
    if (canDeleteRoom(currentRoom)) {
      releaseScreenOfClosedRoom(io, currentRoom);
      roomRepository.delete(roomCode);
    } else {
      roomRepository.update(roomCode, currentRoom);
      broadcastRoomState(io, roomCode, currentRoom);
      maybeStartQuestion(io, roomCode, currentRoom);
      maybeEndGuessPhase(io, roomCode, currentRoom);
    }
  }), graceMs);
}

/** Quelqu'un entre alors que tout le monde était absent : il n'attend plus l'hôte 5 min */
function shortenHostGrace(io, room) {
  const host = findPlayer(room, room.hostPlayerId);
  if (room.gameState === 'playing' || !host || room.players.some(p => p.connected)) return;
  startGrace(io, room, host.id, GAME_GRACE_MS);
}

/**
 * Un autre onglet (même playerId, même jeton) reprend ce joueur : l'ancien est prévenu et
 * sort du canal, au lieu de continuer à afficher une partie où ses actions sont ignorées.
 */
function releasePreviousSocket(io, room, player, newSocketId) {
  const previous = player?.socketId;
  if (!previous || previous === newSocketId) return;
  io.to(previous).emit('room:taken-over', { roomCode: room.code });
  io.in?.(previous)?.socketsLeave?.(room.code);
}

/** Quelqu'un vient de sortir : l'hôte passe à un autre, un salon vide se ferme, le jeu reprend */
function settleDeparture(io, room, wasHost) {
  if (wasHost && room.players.length > 0) transferHost(room);
  if (canDeleteRoom(room)) {
    releaseScreenOfClosedRoom(io, room);
    roomRepository.delete(room.code);
    return;
  }
  roomRepository.update(room.code, room);
  broadcastRoomState(io, room.code, room);
  // Les joueurs restants attendaient peut-être seulement celui-ci pour démarrer,
  // ou pour révéler (tous les autres ont fini ou voté « Passer »)
  maybeStartQuestion(io, room.code, room);
  maybeEndGuessPhase(io, room.code, room);
}

/** Met un joueur dehors : il ne revient pas dans ce salon. `message` : pourquoi, sinon l'hôte */
function putOut(io, room, player, message) {
  kickPlayer(room, player.id);
  roomRepository.cancelGracePeriod(room.code, player.id);
  if (!player.socketId) return;
  io.to(player.socketId).emit('room:kicked', { roomCode: room.code, ...(message ? { message } : {}) });
  io.sockets.sockets.get(player.socketId)?.leave(room.code);
}

// Salons ouverts par adresse (chaque partie en solo en est un) ; sans adresse, un test
const ROOMS_MAX = 60;
const openedRooms = createCounter({ windowMs: 10 * 60_000 });

const BANNED_MESSAGE = 'Ce compte est banni.';

// Les identités des connexions ouvertes : un compte banni n'attend pas la suivante
const openIdentities = new Map(); // identity → io

/** Un compte vient d'être banni : il sort de ses salons et sa connexion n'entre plus dans un autre */
export function ejectAccount(accountId) {
  const servers = new Set(openIdentities.values());
  for (const identity of openIdentities.keys()) {
    if (identity.account?.id === accountId) Object.assign(identity, { account: null, accountKey: null, banned: true });
  }
  for (const io of servers) {
    for (const room of [...roomRepository.getAll()]) {
      for (const player of room.players.filter(p => p.accountId === accountId)) {
        const wasHost = player.isHost || room.hostPlayerId === player.id;
        putOut(io, room, player, BANNED_MESSAGE);
        settleDeparture(io, room, wasHost);
      }
    }
  }
}

/** Le chat d'un compte, coupé ou rendu, là où il joue déjà */
export function setAccountChat(accountId, on) {
  // Une lecture du compte partie avant la décision peut finir après : c'est la décision qui vaut
  for (const identity of openIdentities.keys()) if (identity.account?.id === accountId) identity.chatOff = !on;
  for (const room of roomRepository.getAll()) {
    for (const player of room.players) if (player.accountId === accountId) player.chatOff = !on;
  }
}

/** Un compte vient de changer d'apparence : les salons où il est déjà le voient */
export function refreshRoomAccount(accountId) {
  for (const identity of openIdentities.keys()) if (identity.account?.id === accountId) identity.refresh();
}

// Résolution du compte du jeu d'un cookie de session ; remplaçable en test
let accountLookup = lookupAccount;
export function setAccountLookup(fn) {
  accountLookup = fn || lookupAccount;
}

export function setupRoomHandlers(socket, io) {
  // Identité (phase 7) : le compte du jeu est résolu en arrière-plan à la connexion, jamais
  // attendu ; il est posé sur le joueur de ce socket dès qu'il est connu.
  // Le compte est relu à chaque entrée dans un salon : un avatar changé dans le Profil suit.
  const identity = { accountKey: null, account: null, bound: null, banned: false };
  openIdentities.set(identity, io);
  const cookie = socket.handshake?.headers?.cookie;

  /** Le compte sur le joueur : clés (jamais publiques), look et personnage débloqués */
  function applyAccount(player) {
    const account = identity.account;
    if (account) {
      player.accountKey = identity.accountKey;
      player.accountId = account.id;
      player.look = account.look ?? null;
      player.chatOff = identity.chatOff ?? account.chatOff === true;
      // Le niveau du compte, pour la mini-carte du classement
      player.level = levelOf(account.progress?.xp ?? 0);
    } else {
      // Sans compte : l'avatar « Invité », le même pour tous, dessiné par le client
      player.look = null;
      player.level = null;
      // Déconnecté de son compte entre-temps. Avec une session, la lecture est encore en cours
      if (!cookie?.includes(`${SESSION_COOKIE}=`)) {
        delete player.accountKey;
        delete player.accountId;
        delete player.chatOff;
      }
    }
    // Un personnage à débloquer n'est porté que par un compte qui l'a
    if (!isBaseAllowed(player.avatar, account?.progress ?? emptyProgress()) && isGatedBase(player.avatar)) {
      player.avatar = account && isBaseAllowed(account.avatar, account.progress) ? account.avatar : DEFAULT_AVATAR;
    }
  }

  function refreshAccount() {
    if (!cookie) return;
    Promise.resolve()
      .then(() => accountLookup(cookie))
      .then(account => {
        if (identity.banned) return;
        identity.account = account;
        identity.accountKey = account ? accountKeyOf(account.id) : null;
        if (!account || !identity.bound) return;
        const room = roomRepository.get(identity.bound.roomCode);
        const player = room && findPlayer(room, identity.bound.playerId);
        if (!player) return;
        // Repris entre-temps par un autre onglet : c'est le compte de celui-là qui compte
        if (player.socketId && player.socketId !== socket.id) return;
        const before = JSON.stringify([player.avatar, player.look, player.level]);
        // Personnage à débloquer demandé : le sien s'il l'a, sinon celui du compte
        const requested = identity.bound.requestedAvatar;
        if (isGatedBase(requested)) {
          if (isBaseAllowed(requested, account.progress)) player.avatar = requested;
          else if (isBaseAllowed(account.avatar, account.progress)) player.avatar = account.avatar;
        }
        applyAccount(player);
        if (JSON.stringify([player.avatar, player.look, player.level]) !== before) broadcastRoomState(io, room.code, room);
      })
      .catch(error => console.error('[compte] Résolution impossible', error));
  }
  identity.refresh = refreshAccount;
  refreshAccount();

  function refusedAsBanned() {
    if (identity.banned) sendError(socket, 'ACCOUNT_BANNED', BANNED_MESSAGE);
    return identity.banned;
  }

  /** Pose les empreintes d'appareil et de compte sur le joueur (jamais publiques) */
  function bindIdentity(room, player, deviceSecret, requestedAvatar) {
    if (!player) return;
    const deviceKey = deviceKeyOf(deviceSecret);
    if (deviceKey) player.deviceKey = deviceKey;
    applyAccount(player);
    identity.bound = { roomCode: room.code, playerId: player.id, requestedAvatar };
    refreshAccount();
  }

  socket.on('room:create', withPayload(socket, 'room:create', async ({ playerId, playerName, playerAvatar, categories, defaultTimeLimit, deviceSecret }) => {
    if (refusedAsBanned()) return;
    if (!playerId) {
      sendError(socket, 'INVALID_PLAYER_ID', 'playerId requis');
      return;
    }

    const finalPlayerName = normalizePlayerName(playerName, 'Hôte');
    if (!isValidPlayerId(playerId) || finalPlayerName === null || !isValidCategories(categories) || !isOptionalDeviceSecret(deviceSecret)) {
      sendInvalidPayload(socket);
      return;
    }

    const ip = socket.data?.ip;
    if (ip && openedRooms.hit(ip) > ROOMS_MAX) {
      sendError(socket, 'TOO_MANY_ROOMS', 'Trop de salons ouverts d’ici. Réessaie dans quelques minutes.');
      return;
    }

    const roomCode = generateRoomCode((code) => !!roomRepository.get(code));
    const room = createRoom(
      roomCode,
      playerId,
      socket.id,
      finalPlayerName,
      normalizeCategoryList(categories) ?? [],
      normalizeTimeLimit(defaultTimeLimit),
      normalizeAvatar(playerAvatar, DEFAULT_AVATAR)
    );
    bindIdentity(room, room.players[0], deviceSecret, playerAvatar);
    // Jeton secret renvoyé uniquement au créateur (protège l'identité de l'hôte)
    const sessionToken = issueSessionToken(room, playerId);
    
    roomRepository.create(room);
    socket.join(roomCode);
    
    const state = getRoomState(room);
    socket.emit('room:created', { roomCode, room: state, sessionToken });
    broadcastRoomState(io, roomCode, room);
  }));

  socket.on('room:join', withPayload(socket, 'room:join', async ({ roomCode: typedCode, playerId, playerName, playerAvatar, sessionToken, deviceSecret }) => {
    if (refusedAsBanned()) return;
    // Le code se tape sans souci de casse (UX-01)
    const roomCode = normalizeRoomCodeInput(typedCode);
    if (!playerId) {
      sendError(socket, 'INVALID_PLAYER_ID', 'playerId requis');
      return;
    }

    const finalPlayerName = normalizePlayerName(playerName, 'Joueur');
    if (!isValidPlayerId(playerId) || !isValidRoomCode(roomCode) || finalPlayerName === null || !isOptionalDeviceSecret(deviceSecret)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }

    if (isKicked(room, playerId)) {
      sendError(socket, 'KICKED', 'L’hôte t’a retiré de ce salon.');
      return;
    }

    // Vérifier si le joueur existe déjà (reconnexion)
    const existingPlayer = findPlayer(room, playerId);
    if (existingPlayer) {
      // Le playerId est public : exiger le jeton de session pour reprendre ce joueur
      if (!verifySessionToken(room, playerId, sessionToken)) {
        sendError(socket, 'INVALID_SESSION', 'Session invalide pour ce joueur');
        return;
      }
      // Reconnecter le joueur. Le nom n'est remplacé que par un nom explicite non vide
      // (jamais par le défaut « Joueur ») ; idem pour l'avatar, remplacé seulement s'il est valide
      shortenHostGrace(io, room);
      releasePreviousSocket(io, room, existingPlayer, socket.id);
      reconnectPlayer(room, playerId, socket.id);
      const explicitName = normalizePlayerName(playerName, null);
      if (explicitName) existingPlayer.name = freeName(room, explicitName, playerId);
      existingPlayer.avatar = normalizeAvatar(playerAvatar, existingPlayer.avatar || DEFAULT_AVATAR);
      bindIdentity(room, existingPlayer, deviceSecret, playerAvatar);
      roomRepository.cancelGracePeriod(roomCode, playerId);
      roomRepository.update(roomCode, room);
      socket.join(roomCode);
      
      const state = getRoomState(room);
      socket.emit('room:joined', { room: state, sessionToken });
      
      // Broadcaster immédiatement à tous les autres joueurs
      broadcastRoomState(io, roomCode, room);
      return;
    }

    // Salon public plein : un nouveau joueur n'entre plus (ceux déjà là reviennent)
    if (isRoomFull(room)) {
      sendError(socket, 'ROOM_FULL', 'Ce salon est complet.');
      return;
    }

    // L'hôte a fermé les arrivées en pleine partie
    if (isPlaying(room) && room.lateJoin === false) {
      sendError(socket, 'LATE_JOIN_CLOSED', 'La partie a commencé : l’hôte n’accepte plus de nouveaux joueurs.');
      return;
    }

    shortenHostGrace(io, room);

    // Nouveau joueur - vérifier que la partie n'a pas commencé
    // Si la partie a commencé, permettre quand même la reconnexion et envoyer l'état actuel
    if (!isWaiting(room)) {
      // La partie a déjà commencé, permettre la reconnexion
      // Le joueur recevra l'état actuel de la partie
      addPlayer(room, playerId, socket.id, finalPlayerName, normalizeAvatar(playerAvatar, DEFAULT_AVATAR));
      bindIdentity(room, findPlayer(room, playerId), deviceSecret, playerAvatar);
      const newSessionToken = issueSessionToken(room, playerId);
      roomRepository.update(roomCode, room);
      socket.join(roomCode);
      
      const state = getRoomState(room);
      socket.emit('room:joined', { room: state, sessionToken: newSessionToken });
      syncPlayerToGame(socket, room);
      broadcastRoomState(io, roomCode, room);
      return;
    }

    addPlayer(room, playerId, socket.id, finalPlayerName, normalizeAvatar(playerAvatar, DEFAULT_AVATAR));
    bindIdentity(room, findPlayer(room, playerId), deviceSecret, playerAvatar);
    const newSessionToken = issueSessionToken(room, playerId);
    roomRepository.update(roomCode, room);
    
    // Joindre la room AVANT de broadcaster
    socket.join(roomCode);
    
    const state = getRoomState(room);
    socket.emit('room:joined', { room: state, sessionToken: newSessionToken });
    
    // Broadcaster à tous les autres joueurs (le nouveau joueur a déjà reçu room:joined)
    // Utiliser setImmediate pour s'assurer que le socket est bien dans la room
    setImmediate(() => {
      broadcastRoomState(io, roomCode, room);
    });
  }));

  socket.on('room:rejoin', withPayload(socket, 'room:rejoin', async ({ roomCode, playerId, sessionToken, deviceSecret }) => {
    if (refusedAsBanned()) return;
    if (!playerId) {
      sendError(socket, 'INVALID_PLAYER_ID', 'playerId requis');
      return;
    }

    if (!isValidPlayerId(playerId) || !isValidRoomCode(roomCode) || !isOptionalDeviceSecret(deviceSecret)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }

    const existingPlayer = findPlayer(room, playerId);
    if (!existingPlayer) {
      sendError(socket, 'PLAYER_NOT_FOUND', 'Joueur introuvable dans ce salon');
      return;
    }

    // Le playerId est public : exiger le jeton de session pour reprendre ce joueur
    if (!verifySessionToken(room, playerId, sessionToken)) {
      sendError(socket, 'INVALID_SESSION', 'Session invalide pour ce joueur');
      return;
    }


    // Reconnecter le joueur
    shortenHostGrace(io, room);
    releasePreviousSocket(io, room, existingPlayer, socket.id);
    reconnectPlayer(room, playerId, socket.id);
    bindIdentity(room, existingPlayer, deviceSecret, existingPlayer.avatar);
    roomRepository.cancelGracePeriod(roomCode, playerId);
    roomRepository.update(roomCode, room);
    socket.join(roomCode);
    
    const state = getRoomState(room);
    socket.emit('room:rejoined', { room: state });
    socket.emit('room:state', state);
    syncPlayerToGame(socket, room);
    broadcastRoomState(io, roomCode, room);
  }));

  // Réglages du salon par l'hôte, avant la partie (A-06) : les invités lisent les
  // règles, le nombre d'extraits et les thèmes avant le premier extrait
  socket.on('room:settings', withPayload(socket, 'room:settings', async ({ roomCode, rules, questionCount, categories, defaultTimeLimit, hostPlays, difficulty, teams, isPublic, maxPlayers, lateJoin }) => {
    const safeRules = rules == null ? undefined : normalizeRules(rules, CLASSIC_RULES);
    if (!isValidRoomCode(roomCode) || safeRules === null || !isValidCategories(categories) || (hostPlays !== undefined && typeof hostPlays !== 'boolean') || (difficulty !== undefined && !isValidDifficulty(difficulty)) || (isPublic !== undefined && typeof isPublic !== 'boolean') || (maxPlayers !== undefined && !isValidMaxPlayers(maxPlayers)) || (lateJoin !== undefined && typeof lateJoin !== 'boolean')) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte règle le salon');
      return;
    }
    // Public ou privé, places et arrivées : se changent à tout moment, même en partie
    // (baisser les places ne renvoie personne : seuls les nouveaux attendent)
    const access = (typeof isPublic === 'boolean' && isPublic !== room.isPublic)
      || (maxPlayers !== undefined && maxPlayers !== (room.maxPlayers ?? null))
      || (typeof lateJoin === 'boolean' && lateJoin !== (room.lateJoin !== false));
    if (access) {
      if (typeof isPublic === 'boolean') room.isPublic = isPublic;
      if (maxPlayers !== undefined) room.maxPlayers = maxPlayers;
      if (typeof lateJoin === 'boolean') room.lateJoin = lateJoin;
      if (room.gameState === 'playing') {
        room.updatedAt = Date.now();
        broadcastRoomState(io, roomCode, room);
        return;
      }
    }
    if (room.gameState === 'playing') return;

    if (safeRules) room.rules = safeRules;
    const count = normalizeQuestionCount(questionCount);
    if (count !== null) room.lobbyQuestionCount = count;
    const chosen = normalizeCategoryList(categories);
    if (chosen) room.categories = chosen;
    if (defaultTimeLimit !== undefined) room.defaultTimeLimit = normalizeTimeLimit(defaultTimeLimit, room.defaultTimeLimit);
    // L'hôte joue ou anime (DR-10)
    if (typeof hostPlays === 'boolean') {
      room.hostPlays = hostPlays;
      refreshAnimators(room);
    }
    // Difficulté du tirage (D-02) : mixed, easy ou expert
    if (difficulty !== undefined) room.difficulty = difficulty;
    // Équipes (N-04) : 0, 2, 3 ou 4 ; une autre valeur est ignorée. Chaque joueur sans
    // équipe active rejoint la plus petite, 0 retire les équipes.
    if (isValidTeamCount(teams) && teams !== (room.teams ?? 0)) {
      room.teams = teams;
      assignTeams(room);
      resetTeamScores(room);
    }
    room.updatedAt = Date.now();
    roomRepository.update(roomCode, room);
    broadcastRoomState(io, roomCode, room);
  }));

  // Équipes (N-04) : un joueur choisit son équipe ; l'hôte peut placer un autre joueur
  // (`playerId`). Hors partie seulement, jamais pour l'animateur.
  socket.on('room:team', withPayload(socket, 'room:team', ({ roomCode, team, playerId }) => {
    if (!isValidRoomCode(roomCode) || !TEAM_IDS.includes(team) || (playerId !== undefined && !isValidPlayerId(playerId))) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }
    const me = findPlayerBySocketId(room, socket.id);
    if (!me) {
      sendError(socket, 'PLAYER_NOT_FOUND', 'Joueur introuvable dans ce salon');
      return;
    }
    const targetId = playerId ?? me.id;
    if (targetId !== me.id && !me.isHost) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte place un autre joueur');
      return;
    }
    const result = setPlayerTeam(room, targetId, team);
    if (!result.ok) {
      const messages = {
        PLAYING: ['GAME_IN_PROGRESS', 'Les équipes se changent avant la partie'],
        NO_TEAMS: ['TEAM_INVALID', 'Ce salon joue sans équipes'],
        INVALID_TEAM: ['TEAM_INVALID', 'Cette équipe n’est pas en jeu'],
        PLAYER_NOT_FOUND: ['PLAYER_NOT_FOUND', 'Joueur introuvable dans ce salon'],
        ANIMATOR: ['ANIMATOR_NO_TEAM', 'L’animateur n’a pas d’équipe']
      };
      sendError(socket, ...(messages[result.reason] || ['TEAM_INVALID', 'Équipe refusée']));
      return;
    }
    roomRepository.update(roomCode, room);
    broadcastRoomState(io, roomCode, room);
  }));

  // Retirer un joueur (UX-02) : l'hôte seul, jamais lui-même. Le joueur retiré reçoit
  // un message neutre et ne revient pas avec le même jeton.
  socket.on('room:kick', withPayload(socket, 'room:kick', ({ roomCode, playerId }) => {
    if (!isValidRoomCode(roomCode) || !isValidPlayerId(playerId)) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte retire un joueur');
      return;
    }
    const target = findPlayer(room, playerId);
    if (!target || target.isHost) return;
    putOut(io, room, target);
    settleDeparture(io, room, false);
  }));

  // « Tu entends ? » (A-14) : le joueur a joué le son de test dans le salon
  socket.on('room:sound-check', withPayload(socket, 'room:sound-check', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    const player = room && findPlayerBySocketId(room, socket.id);
    if (!player || player.soundChecked) return;
    player.soundChecked = true;
    roomRepository.update(roomCode, room);
    broadcastRoomState(io, roomCode, room);
  }));

  // « Danser » au salon, et en partie quand une télé montre les personnages
  socket.on('room:dance', withPayload(socket, 'room:dance', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    const player = room && (isWaiting(room) || room.screen?.connected) && findPlayerBySocketId(room, socket.id);
    const now = Date.now();
    if (!player || now - (player.lastDanceAt ?? 0) < DANCE_COOLDOWN_MS) return;
    player.lastDanceAt = now;
    player.dances = (player.dances ?? 0) + 1;
    io.to(roomCode).emit('room:dance', { playerId: player.id, count: player.dances });
  }));

  socket.on('update-player-name', withPayload(socket, 'update-player-name', ({ roomCode, playerName }) => {
    const finalPlayerName = normalizePlayerName(playerName, null);
    if (!isValidRoomCode(roomCode) || !finalPlayerName) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon introuvable');
      return;
    }

    updatePlayerName(room, socket.id, finalPlayerName);
    roomRepository.update(roomCode, room);
    broadcastRoomState(io, roomCode, room);
  }));

  socket.on('room:leave', withPayload(socket, 'room:leave', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) return;

    const player = findPlayerBySocketId(room, socket.id);
    if (!player) return;

    const playerId = player.id;
    // Lire le rôle avant le retrait : après, le joueur n'est plus dans la liste
    const wasHost = player.isHost || room.hostPlayerId === playerId;
    removePlayer(room, playerId);
    roomRepository.cancelGracePeriod(roomCode, playerId);
    socket.leave(roomCode);

    settleDeparture(io, room, wasHost);
  }));

  // Gestion améliorée des déconnexions
  socket.on('disconnect', safeTimerCallback('disconnect', () => {
    openIdentities.delete(identity);
    // Trouver toutes les rooms où ce socket est présent
    const allRooms = roomRepository.getAll();
    
    allRooms.forEach(room => {
      const player = findPlayerBySocketId(room, socket.id);
      if (!player) return;

      const playerId = player.id;
      const roomCode = room.code;
      
      // Marquer comme déconnecté (grace period)
      markPlayerDisconnected(room, socket.id);
      roomRepository.update(roomCode, room);
      
      startGrace(io, room, playerId);
      
      // Broadcast immédiat de l'état (joueur déconnecté)
      broadcastRoomState(io, roomCode, room);
      // Un joueur déconnecté ne bloque ni le départ ni la révélation
      maybeStartQuestion(io, roomCode, room);
      maybeEndGuessPhase(io, roomCode, room);
    });
  }));
}

