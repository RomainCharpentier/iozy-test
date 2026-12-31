/**
 * Domaine métier pur - Gestion des salons
 * Aucune dépendance externe (pas de Socket.io, Express, etc.)
 */

import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { otherAcceptedAnswers } from './answerUtils.js';
import { artistNames, cleanFields, guessKeys, SHOWN_FIELD_KEYS } from './questionFields.js';
import { getPublicEvening } from './recap.js';
import { isSurvival, joinSurvival } from './survival.js';
import { assignTeams, publicTeamScores } from './teams.js';

// Avatar attribué quand le client n'en fournit pas (ou en fournit un invalide)
export const DEFAULT_AVATAR = '🎮';

/**
 * Alphabet des codes de salon : lisible de loin et dicté sans ambiguïté
 * (ni 0 ni O, ni 1 ni I ; UX-01).
 */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

/**
 * Génère un code de salon ; `exists(code)` écarte un code déjà pris.
 */
export function generateRoomCode(exists = () => false) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    }
    if (!exists(code)) return code;
  }
  throw new Error('Aucun code de salon libre');
}

/** Code tapé par un joueur : majuscules, sans espaces */
export function normalizeRoomCodeInput(code) {
  return typeof code === 'string' ? code.trim().toUpperCase() : code;
}

/**
 * Crée un nouveau salon
 */
export function createRoom(roomCode, hostPlayerId, hostSocketId, hostName, categories, defaultTimeLimit = 5, hostAvatar = DEFAULT_AVATAR) {
  return {
    code: roomCode,
    hostPlayerId, // UUID persistant du host
    players: [{
      id: hostPlayerId, // UUID persistant
      socketId: hostSocketId, // socket.id (peut changer)
      name: hostName || 'Hôte',
      avatar: hostAvatar || DEFAULT_AVATAR,
      score: 0,
      isHost: true,
      connected: true,
      team: null
    }],
    categories,
    questions: [],
    currentQuestionIndex: 0,
    gameState: 'waiting', // waiting, playing, finished
    createdAt: Date.now(),
    updatedAt: Date.now(),
    defaultTimeLimit,
    // Jetons de session secrets { playerId: sessionToken } - jamais diffusés
    sessionTokens: {},
    // L'hôte joue (true) ou anime (false, DR-10)
    hostPlays: true,
    // Écran de salon jumelé (N-03) : { socketId, connected, token } ; jamais diffusé tel quel
    screen: null,
    // Pause (F-05) : { reason: 'host' | 'screen-lost', since, phase, remainingMs }
    pause: null,
    // Équipes (N-04) : 0 = chacun pour soi, 2 à 4 ; cumul de la partie par équipe
    teams: 0,
    teamScores: null,
    // Salon public : listé sur l'accueil, plafonné à PUBLIC_MAX_PLAYERS (privé par défaut)
    isPublic: false,
    // Places (l'hôte compris) : null = sans limite (12 pour un salon public)
    maxPlayers: null,
    // Un nouveau joueur peut-il entrer en pleine partie ? (ceux déjà là reviennent toujours)
    lateJoin: true,
    // État du jeu pour synchronisation
    game: null // { questionIndex, startedAt, durationMs, answers: { playerId: answer } }
  };
}

/**
 * Vérifie si un joueur est l'hôte du salon
 */
export function isHost(room, socketId) {
  if (!room) return false;
  // Vérifier par socketId ou playerId
  const player = findPlayerBySocketId(room, socketId) || findPlayer(room, socketId);
  return player && player.isHost;
}

/**
 * Trouve un joueur par son socketId
 */
export function findPlayerBySocketId(room, socketId) {
  if (!room) return null;
  return room.players.find(p => p.socketId === socketId);
}

/**
 * Vérifie si le salon est en attente
 */
export function isWaiting(room) {
  return room && room.gameState === 'waiting';
}

/**
 * Vérifie si le salon est en cours de jeu
 */
export function isPlaying(room) {
  return room && room.gameState === 'playing';
}

/**
 * Trouve un joueur dans un salon par playerId
 */
export function findPlayer(room, playerId) {
  if (!room) return null;
  return room.players.find(p => p.id === playerId);
}

/**
 * Le nom porté dans le salon : « Léa 2 » s'il y a déjà une Léa, sinon le classement et les
 * bulles ne disent plus qui est qui
 */
export function freeName(room, name, playerId) {
  const taken = new Set(room.players.filter(p => p.id !== playerId).map(p => p.name?.toLowerCase()));
  let free = name;
  for (let n = 2; taken.has(free?.toLowerCase()); n++) free = `${name.slice(0, 27)} ${n}`;
  return free;
}

/**
 * Ajoute un joueur à un salon.
 * Sans avatar fourni : DEFAULT_AVATAR pour un nouveau joueur, avatar conservé pour un joueur existant.
 */
export function addPlayer(room, playerId, socketId, playerName, playerAvatar) {
  if (!room) return null;
  
  // Vérifier si le joueur existe déjà par playerId
  const existingPlayer = findPlayer(room, playerId);
  if (existingPlayer) {
    // Mise à jour du socketId et reconnexion
    existingPlayer.socketId = socketId;
    existingPlayer.connected = true;
    existingPlayer.disconnectedAt = undefined;
    // Mettre à jour aussi le nom et avatar au cas où ils auraient changé
    if (playerName) existingPlayer.name = freeName(room, playerName, playerId);
    if (playerAvatar) existingPlayer.avatar = playerAvatar;
    room.updatedAt = Date.now();
    return room;
  }

  const player = {
    id: playerId, // UUID persistant
    socketId, // socket.id actuel
    name: freeName(room, playerName, playerId),
    avatar: playerAvatar || DEFAULT_AVATAR,
    score: 0,
    isHost: false,
    connected: true,
    team: null
  };

  room.players.push(player);
  // Équipes (N-04) : le nouveau venu rejoint la plus petite équipe
  assignTeams(room);
  joinSurvival(room, player);
  room.updatedAt = Date.now();
  return room;
}

/**
 * Retire un joueur d'un salon (par socketId ou playerId)
 */
export function removePlayer(room, socketIdOrPlayerId) {
  if (!room) return null;

  const playerIndex = room.players.findIndex(p => 
    p.id === socketIdOrPlayerId || p.socketId === socketIdOrPlayerId
  );
  if (playerIndex === -1) return room;

  const [removed] = room.players.splice(playerIndex, 1);
  if (room.sessionTokens && removed) {
    delete room.sessionTokens[removed.id];
  }
  room.updatedAt = Date.now();
  return room;
}

/**
 * Génère (ou régénère) le jeton de session secret d'un joueur.
 * Ce jeton n'est renvoyé qu'au joueur concerné et prouve son identité lors d'un rejoin.
 */
export function issueSessionToken(room, playerId) {
  if (!room || !playerId) return null;
  if (!room.sessionTokens) room.sessionTokens = {};
  const token = randomUUID();
  room.sessionTokens[playerId] = token;
  return token;
}

/**
 * Vérifie le jeton de session d'un joueur (comparaison à temps constant)
 */
export function verifySessionToken(room, playerId, token) {
  if (!room || !playerId || typeof token !== 'string') return false;
  const expected = room.sessionTokens?.[playerId];
  if (typeof expected !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Vue publique d'un joueur : ni socketId ni jeton de session
 */
export function toPublicPlayer(player) {
  if (!player) return player;
  return {
    id: player.id,
    name: player.name,
    avatar: player.avatar || DEFAULT_AVATAR,
    score: player.score,
    isHost: player.isHost || false,
    connected: player.connected || false,
    // « Tu entends ? » (A-14) : le joueur a testé le son dans le salon
    soundChecked: player.soundChecked === true,
    // Animateur (DR-10) : l'hôte qui ne joue pas
    isAnimator: player.isAnimator === true,
    // Équipe (N-04) : rose, violet, cyan, ambre, ou null
    team: typeof player.team === 'string' ? player.team : null,
    // Série en cours : extraits trouvés d'affilée (3 et plus : « en feu »)
    streak: Number.isInteger(player.streak) ? player.streak : 0,
    // « Survie » : vies restantes (null hors survie), extraits de la dernière vie perdue et de la chute
    lives: player.lives ?? null,
    lostAt: player.lostAt ?? null,
    outAt: player.outAt ?? null,
    // Avatar composé d'un compte (fond, cadre, accessoire, titre), ou null
    look: player.look ?? null,
    // Niveau du compte (mini-carte du classement), null sans compte
    level: Number.isInteger(player.level) ? player.level : null
  };
}

export function toPublicPlayers(players) {
  return (players || []).map(toPublicPlayer);
}

/**
 * Vue publique d'une question : la réponse n'est jamais envoyée avant le reveal.
 * L'indice (hint) est conservé : il est conçu pour être affiché pendant la devinette.
 */
export function toPublicQuestion(question) {
  if (!question) return question;
  // `fields` (valeurs) reste secret jusqu'au reveal ; `guess` (les clés à deviner) est public
  // `aliases` (autres réponses acceptées, A-02) : aussi secrets que la réponse
  const { answer, fields, aliases, ...publicQuestion } = question;
  // Type de morceau (« Opening ») : montré dès la devinette, jamais à deviner ; le numéro attend le reveal
  const shown = {};
  for (const key of SHOWN_FIELD_KEYS) {
    if (typeof fields?.[key] === 'string' && fields[key]) shown[key] = fields[key];
  }
  if (Object.keys(shown).length > 0) publicQuestion.publicFields = shown;
  // Un duo à trouver : combien d'artistes, jamais lesquels
  if (guessKeys(question).includes('artist')) {
    const count = artistNames(fields.artist).length;
    if (count > 1) publicQuestion.artists = count;
  }
  return publicQuestion;
}

export function toPublicQuestions(questions) {
  return (questions || []).map(toPublicQuestion);
}

/**
 * Marque un joueur comme déconnecté (grace period)
 */
export function markPlayerDisconnected(room, socketId) {
  if (!room) return null;
  
  const player = findPlayerBySocketId(room, socketId);
  if (player) {
    player.connected = false;
    player.socketId = null; // Retirer le socketId mais garder le player
    player.disconnectedAt = Date.now(); // Timestamp de déconnexion
    room.updatedAt = Date.now();
  }
  
  return room;
}

/**
 * Reconnecte un joueur (pendant grace period)
 */
export function reconnectPlayer(room, playerId, socketId) {
  if (!room) return null;
  
  const player = findPlayer(room, playerId);
  if (player) {
    player.socketId = socketId;
    player.connected = true;
    player.disconnectedAt = undefined; // Réinitialiser le timestamp
    room.updatedAt = Date.now();
  }
  
  return room;
}

/**
 * Met à jour le nom d'un joueur
 */
export function updatePlayerName(room, socketId, newName) {
  if (!room) return null;

  const player = findPlayerBySocketId(room, socketId) || findPlayer(room, socketId);
  if (player) {
    player.name = freeName(room, newName, player.id);
    room.updatedAt = Date.now();
  }

  return room;
}

/**
 * Transfère l'hôte à un autre joueur connecté
 */
export function transferHost(room) {
  if (!room || room.players.length === 0) return null;

  // Retirer le statut d'hôte de tous les joueurs
  room.players.forEach(p => p.isHost = false);

  // Trouver le premier joueur connecté
  const connectedPlayer = room.players.find(p => p.connected);
  if (connectedPlayer) {
    room.hostPlayerId = connectedPlayer.id;
    connectedPlayer.isHost = true;
  } else if (room.players.length > 0) {
    // Fallback: prendre le premier joueur même s'il n'est pas connecté
    room.hostPlayerId = room.players[0].id;
    room.players[0].isHost = true;
  }

  // Hors partie, le nouvel hôte prend le rôle choisi pour l'hôte (joueur ou animateur)
  if (room.gameState !== 'playing') refreshAnimators(room);
  room.updatedAt = Date.now();
  return room;
}

/**
 * Animateur (DR-10) : avec `hostPlays === false`, l'hôte anime au lieu de jouer.
 * Posé au départ de la partie et au réglage du salon ; pendant une partie, le rôle
 * reste à celui qui l'avait au départ.
 */
export function refreshAnimators(room) {
  if (!room) return;
  const animates = room.hostPlays === false;
  for (const player of room.players) {
    player.isAnimator = animates && player.isHost === true;
  }
  // L'animateur quitte son équipe ; l'hôte qui rejoue en retrouve une (N-04)
  assignTeams(room);
}

export function isAnimator(player) {
  return player?.isAnimator === true;
}

/** Joueurs qui jouent vraiment : l'animateur ne marque pas et n'est pas classé */
export function playingPlayers(players) {
  return (players || []).filter(p => !isAnimator(p));
}

/** Le socket est-il l'écran de ce salon ? */
export function isScreenSocket(room, socketId) {
  return !!room?.screen && !!socketId && room.screen.socketId === socketId;
}

/** Jumelle un écran (N-03) : nouveau jeton secret ; renvoie `{ token, previousSocketId }` */
export function pairScreen(room, socketId) {
  const previousSocketId = room.screen?.socketId ?? null;
  const token = randomUUID();
  room.screen = { socketId, connected: true, token };
  room.updatedAt = Date.now();
  return { token, previousSocketId };
}

/** Jeton d'écran (comparaison à temps constant) */
export function verifyScreenToken(room, token) {
  const expected = room?.screen?.token;
  if (typeof expected !== 'string' || typeof token !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Où en est le départ de la question (F-03, N-03) : les joueurs connectés (l'animateur
 * ne compte pas, sauf s'il est seul) et l'écran connecté doivent être prêts.
 */
export function readyStatus(room) {
  const game = room?.game;
  const ready = game?.readyPlayers instanceof Set ? game.readyPlayers : new Set();
  const connected = (room?.players || []).filter(p => p.connected);
  const players = playingPlayers(connected).length > 0 ? playingPlayers(connected) : connected;
  const screenWaited = room?.screen?.connected === true;
  const screenReady = game?.screenReady === true;
  const playersReady = players.filter(p => ready.has(p.id)).length;
  return {
    allReady: players.length > 0 && playersReady === players.length && (!screenWaited || screenReady),
    someoneReady: connected.some(p => ready.has(p.id)) || (screenWaited && screenReady),
    readyCount: playersReady,
    totalPlayers: players.length,
    // Sockets à resynchroniser au « go » s'ils n'étaient pas prêts
    waitingScreen: screenWaited && !screenReady
  };
}

/**
 * Retire un joueur à la demande de l'hôte (UX-02) : son jeton est révoqué et son
 * identifiant refusé ensuite, il ne revient pas avec le même jeton.
 */
export function kickPlayer(room, playerId) {
  if (!room) return null;
  const player = findPlayer(room, playerId);
  if (!player) return null;
  removePlayer(room, playerId);
  if (!Array.isArray(room.kickedPlayerIds)) room.kickedPlayerIds = [];
  if (!room.kickedPlayerIds.includes(playerId)) room.kickedPlayerIds.push(playerId);
  return player;
}

/** Un joueur retiré par l'hôte ne rentre plus dans ce salon */
export function isKicked(room, playerId) {
  return Array.isArray(room?.kickedPlayerIds) && room.kickedPlayerIds.includes(playerId);
}

/**
 * Ce que la page d'invitation montre avant de demander quoi que ce soit (UX-01) :
 * qui invite, qui est là, où en est la partie, ce qui attend. Ni identifiant ni jeton.
 */
export function getRoomPreview(room) {
  if (!room) return null;
  const host = room.players.find(p => p.isHost) || null;
  return {
    code: room.code,
    phase: room.gameState,
    host: host ? { name: host.name, avatar: host.avatar || DEFAULT_AVATAR } : null,
    players: room.players.map(p => ({ name: p.name, avatar: p.avatar || DEFAULT_AVATAR, look: p.look ?? null, isHost: !!p.isHost })),
    questionIndex: room.gameState === 'playing' ? room.game?.questionIndex ?? 0 : null,
    totalQuestions: room.gameState === 'playing' && !isSurvival(room) ? room.questions?.length ?? 0 : null,
    settings: {
      categories: room.categories,
      defaultTimeLimit: room.defaultTimeLimit,
      questionCount: room.lobbyQuestionCount ?? null,
      rules: room.rules ?? null,
      hostPlays: room.hostPlays !== false,
      // Difficulté du tirage (D-02)
      difficulty: room.difficulty ?? 'mixed',
      // Équipes (N-04) : 0 = chacun pour soi
      teams: room.teams ?? 0,
      isPublic: room.isPublic === true,
      maxPlayers: maxPlayersOf(room),
      chosenMaxPlayers: room.maxPlayers ?? null,
      lateJoin: room.lateJoin !== false
    },
    full: isRoomFull(room)
  };
}

/** Un salon public n'accueille pas plus de joueurs (l'hôte compris) */
export const PUBLIC_MAX_PLAYERS = 12;
/** La liste de l'accueil s'arrête là */
export const PUBLIC_LIST_MAX = 30;

/** Places au choix de l'hôte (l'hôte compris) ; null = sans limite */
export const MAX_PLAYER_CHOICES = [2, 4, 6, 8, 10, 12, 16, 20];

export function isValidMaxPlayers(value) {
  return value === null || MAX_PLAYER_CHOICES.includes(value);
}

/** Même « sans limite » : au-delà, chaque message du salon coûte trop cher au serveur */
export const ROOM_PLAYERS_MAX = 50;

/** Le plafond du salon : celui de l'hôte, sinon 12 en public, sinon aucun */
export function maxPlayersOf(room) {
  if (!room) return null;
  if (MAX_PLAYER_CHOICES.includes(room.maxPlayers)) return room.maxPlayers;
  return room.isPublic === true ? PUBLIC_MAX_PLAYERS : null;
}

/** Plus de place pour un nouveau joueur */
export function isRoomFull(room) {
  return room.players.length >= (maxPlayersOf(room) ?? ROOM_PLAYERS_MAX);
}

/**
 * Les salons publics, pour l'accueil : ceux où au moins un joueur est là, ouverts
 * d'abord, puis les plus remplis. Ni identifiant, ni jeton, ni réponse.
 */
export function listPublicRooms(rooms) {
  const list = [];
  for (const room of rooms) {
    if (room.isPublic !== true || !room.players.some(p => p.connected !== false)) continue;
    const host = room.players.find(p => p.isHost) || null;
    list.push({
      code: room.code,
      phase: room.gameState,
      host: host ? { name: host.name, avatar: host.avatar || DEFAULT_AVATAR, look: host.look ?? null } : null,
      // Les visages de la carte : ce qu'ils portent, rien d'autre
      looks: room.players.filter(p => p.connected !== false).slice(0, 3).map(p => p.look ?? null),
      players: room.players.length,
      maxPlayers: maxPlayersOf(room),
      full: isRoomFull(room),
      questionIndex: room.gameState === 'playing' ? room.game?.questionIndex ?? 0 : null,
      totalQuestions: room.gameState === 'playing' && !isSurvival(room) ? room.questions?.length ?? 0 : null,
      settings: {
        categories: room.categories,
        mode: room.rules?.mode ?? 'classic',
        survival: isSurvival(room),
        questionCount: isSurvival(room) ? null : room.lobbyQuestionCount ?? null,
        teams: room.teams ?? 0,
      },
      createdAt: room.createdAt,
    });
  }
  const order = phase => (phase === 'playing' ? 1 : 0);
  list.sort((a, b) => order(a.phase) - order(b.phase) || Number(a.full) - Number(b.full) || b.players - a.players || b.createdAt - a.createdAt);
  return list.slice(0, PUBLIC_LIST_MAX).map(({ createdAt, ...rest }) => rest);
}

/**
 * Vérifie si un salon peut être supprimé (plus de joueurs)
 */
export function canDeleteRoom(room) {
  return room && room.players.length === 0;
}

/** Un champ vidé (réponse effacée) ne compte pas comme une réponse */
export function hasAnswered(game, playerId) {
  return [game?.answers?.[playerId], ...Object.values(game?.fieldAnswers?.[playerId] || {})]
    .some((text) => Boolean(text?.trim()));
}

/**
 * État de jeu diffusable : les réponses des joueurs sont remplacées par la liste
 * de ceux qui ont répondu ; la bonne réponse n'apparaît qu'après la validation (reveal).
 */
function getPublicGame(room) {
  if (!room.game) return null;
  const { answers, fieldAnswers, guesses, themePick, ...game } = room.game;
  // « Le dernier choisit » : qui, entre quoi, et le temps qu'il lui reste (figé en pause)
  if (themePick) {
    const { playerId, themes, durationMs } = themePick;
    const remainingMs = room.pause?.remainingMs ?? Math.max(0, room.game.revealEndsAt - Date.now());
    game.themePick = { playerId, themes, durationMs, remainingMs };
  }
  game.answeredPlayers = [...new Set([...Object.keys(answers || {}), ...Object.keys(fieldAnswers || {})])]
    .filter((id) => hasAnswered(room.game, id));
  // Règle « rapidité » : qui a trouvé le titre (jamais quoi ni combien d'essais)
  game.foundPlayers = Object.keys(guesses || {}).filter(id => guesses[id].main.found);
  if (room.game.validatedAnswers?._validated === true) {
    game.correctAnswer = room.questions?.[room.game.questionIndex]?.answer;
    game.acceptedAnswers = otherAcceptedAnswers(room.questions?.[room.game.questionIndex]);
    game.correctFields = cleanFields(room.questions?.[room.game.questionIndex]?.fields);
    game.playerFields = fieldAnswers || {};
    // Déjà publiques après la validation (game:answers-validated) : un joueur qui recharge
    // pendant le reveal retrouve sa réponse
    game.playerAnswers = answers || {};
    const { questionIndex } = room.game;
    const round = (room.roundHistory || []).find(r => r.questionIndex === questionIndex);
    if (round) {
      // « Survie » : des vies, pas de points
      if (!isSurvival(room)) game.roundPoints = round.roundPoints;
      game.foundAt = round.foundAt;
    }
  }
  return game;
}

/**
 * Récupère l'état complet de la room pour synchronisation
 */
export function getRoomState(room) {
  if (!room) return null;
  
  const state = {
    code: room.code,
    hostPlayerId: room.hostPlayerId,
    players: toPublicPlayers(room.players),
    phase: room.gameState, // waiting, playing, finished
    settings: {
      categories: room.categories,
      defaultTimeLimit: room.defaultTimeLimit,
      // Réglés par l'hôte dans le salon (room:settings), lus par les invités (A-06)
      questionCount: room.lobbyQuestionCount ?? null,
      rules: room.rules ?? null,
      // L'hôte joue ou anime (DR-10)
      hostPlays: room.hostPlays !== false,
      // Difficulté du tirage (D-02) : mixed, easy, expert
      difficulty: room.difficulty ?? 'mixed',
      // Équipes (N-04) : 0 = chacun pour soi, 2 à 4
      teams: room.teams ?? 0,
      // Salon public (listé sur l'accueil) et son plafond
      isPublic: room.isPublic === true,
      // Plafond en vigueur, et le choix de l'hôte (null = par défaut)
      maxPlayers: maxPlayersOf(room),
      chosenMaxPlayers: room.maxPlayers ?? null,
      // Arrivées en pleine partie
      lateJoin: room.lateJoin !== false
    },
    // Cumul de la partie par équipe (N-04), null sans équipes
    teamScores: publicTeamScores(room),
    // Écran de salon (N-03) : jamais son socket ni son jeton
    screen: room.screen ? { connected: room.screen.connected === true } : null,
    // Pause (F-05)
    pause: room.pause ? { reason: room.pause.reason, since: room.pause.since } : null,
    game: getPublicGame(room), // { questionIndex, startedAt, durationMs, answeredPlayers, ... }
    // Classement de la soirée (N-07), cumulé sur les parties du salon
    evening: getPublicEvening(room),
    // Après la partie : récapitulatif (A-04), pour qui recharge
    recap: room.gameState === 'finished' ? room.lastRecap ?? null : null,
    // Le classement de la partie, entier même si quelqu'un est parti depuis
    finalPlayers: room.gameState === 'finished' ? room.finalPlayers ?? null : null,
    questions: toPublicQuestions(room.questions), // Questions sans les réponses
    updatedAt: room.updatedAt
  };
  
  // Calculer le temps restant depuis le serveur pour synchronisation parfaite
  if (state.game && room.gameState === 'playing') {
    const now = Date.now();
    
    if (room.game.readyPlayers instanceof Set) {
      state.game.readyPlayers = Array.from(room.game.readyPlayers);
    }
    
    const { allReady, readyCount, totalPlayers } = readyStatus(room);
    
    if (state.game.startedAt && state.game.durationMs) {
      state.game.step = 'playing';
      const elapsed = now - state.game.startedAt;
      // En pause, le chrono est figé (F-05)
      state.game.timeRemainingMs = room.pause?.phase === 'guess'
        ? room.pause.remainingMs
        : Math.max(0, state.game.durationMs - elapsed);
      state.game.serverTime = now;
    } else if (state.game.goAt) {
      state.game.step = 'starting';
      state.game.serverTime = now;
    } else if (allReady) {
      state.game.step = 'ready';
      state.game.readyCount = readyCount;
      state.game.totalPlayers = totalPlayers;
    } else {
      state.game.step = 'loading';
      state.game.readyCount = readyCount;
      state.game.totalPlayers = totalPlayers;
    }
  }
  
  return state;
}





