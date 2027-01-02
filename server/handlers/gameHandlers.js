/**
 * Gestionnaires d'événements Socket.io pour le jeu
 */

import { isHost, getRoomState, hasAnswered, findPlayerBySocketId, toPublicPlayers, toPublicQuestion, toPublicQuestions, readyStatus, isScreenSocket, isAnimator, playingPlayers } from '../domain/room.js';
import { startGame, restartGame, storeAnswer, validateAnswers, voteSkip, resetSkipVotes, nextQuestion, getGameState, getCorrectAnswer, getAcceptedAnswers, getCorrectFields } from '../domain/game.js';
import { sanitizeQuestionsStartTime } from '../domain/questionMedia.js';
import { sanitizeQuestionsFields, normalizeFieldAnswers } from '../domain/questionFields.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { broadcastRoomState, sendError } from './emit.js';
import { loadQuestions } from '../infrastructure/questionRepository.js';
import { buildPool, normalizeCategoryList, playableQuestions, questionKey } from '../domain/bank.js';
import { findAccountById } from '../infrastructure/accountRepository.js';
import { isEditor } from '../domain/account.js';
import { loadDeadKeys, recordFlag, recordMediaReport } from '../infrastructure/linkCheckRepository.js';
import { isSongWithArtist } from '../domain/artists.js';
import { normalizeRules, isSpeedRound, submitGuess, guessStateOf, everyoneDone, CLASSIC_RULES } from '../domain/round.js';
import { FIELD_KEY_RE, cleanFields, guessKeys } from '../domain/questionFields.js';
import { getPublicEvening } from '../domain/recap.js';
import { rememberFinishedGame, awardProgress } from './eveningRecorder.js';
import { isValidDifficulty, difficultyRanks } from '../domain/difficulty.js';
import { applyThemePick, startThemePick } from '../domain/themePick.js';
import { loadExtractStats } from '../infrastructure/extractStatsRepository.js';
import { assignTeams, teamsReady } from '../domain/teams.js';
import { normalizeChatMessage, tryChat } from '../domain/chat.js';
import {
  withPayload,
  safeTimerCallback,
  sendInvalidPayload,
  isValidRoomCode,
  isValidQuestionList,
  isValidCategories,
  normalizeTimeLimit,
  normalizeQuestionCount,
  normalizeAnswerInput,
  LIMITS
} from './validation.js';

// Avance du signal « go » sur le départ effectif du chrono (ms)
const GO_LEAD_MS = 1000;

/**
 * Synchronise un joueur (ou l'écran de salon) qui rejoint une partie en cours :
 * le `game:start` public sur la question en cours, puis `game:sync` ; en pause,
 * le chrono est figé et `game:paused` suit ; l'animateur reçoit la réponse.
 */
export function syncPlayerToGame(socket, room) {
  if (room.gameState !== 'playing' || !room.game) {
    return;
  }

  const gameStartData = {
    currentQuestion: toPublicQuestion(room.questions[room.game.questionIndex]),
    questions: toPublicQuestions(room.questions),
    questionIndex: room.game.questionIndex,
    players: toPublicPlayers(room.players),
    defaultTimeLimit: room.defaultTimeLimit,
    durationMs: room.game.durationMs,
    rules: room.rules ?? null
  };
  socket.emit('game:start', gameStartData);
  emitGuessState(socket, room);

  // Si la partie a déjà démarré, synchroniser directement avec le temps restant
  if (room.game.startedAt && room.game.durationMs) {
    socket.emit('game:sync', buildSyncPayload(room));
  } else if (room.game.goAt && room.game.goAt - Date.now() <= 1000) {
    // « go » imminent ; pendant la transition, le joueur recevra le game:go diffusé à tous
    // La partie attend le signal "go", envoyer les informations de synchronisation
    socket.emit('game:go', {
      goAt: room.game.goAt,
      startedAt: room.game.startedAt || room.game.goAt,
      durationMs: room.game.durationMs,
      serverTime: Date.now()
    });
  }

  if (room.pause) {
    socket.emit('game:paused', pausedPayload(room));
  }

  const player = findPlayerBySocketId(room, socket.id);
  if (isAnimator(player) && room.game.startedAt) {
    socket.emit('game:animator-answer', animatorAnswerOf(room));
  }

  // Classique : sa propre réponse déjà enregistrée, perdue à l'écran par un rechargement
  const text = room.game.answers?.[player?.id] ?? '';
  const fields = room.game.fieldAnswers?.[player?.id] ?? {};
  if (!isSpeedRound(room) && !room.game.validatedAnswers?._validated && (text || Object.keys(fields).length > 0)) {
    const atMs = room.game.answeredAt?.[player?.id];
    socket.emit('game:my-answer', { questionIndex: room.game.questionIndex, text, fields, atMs });
  }
}

/**
 * `game:sync` de la question en cours. En pause (F-05), le temps restant est figé
 * et `startedAt` est recalé pour que `startedAt + durationMs - serverTime` le redonne.
 */
function buildSyncPayload(room) {
  const game = room.game;
  const now = Date.now();
  const frozen = room.pause?.phase === 'guess' ? room.pause.remainingMs : null;
  const timeRemainingMs = frozen ?? Math.max(0, game.durationMs - (now - game.startedAt));
  const payload = {
    startedAt: frozen === null ? game.startedAt : now + frozen - game.durationMs,
    durationMs: game.durationMs,
    timeRemainingMs,
    serverTime: now,
    questionIndex: game.questionIndex
  };
  if (game.validatedAnswers?._validated) {
    // Révélation en cours : son temps restant (figé en pause)
    payload.phase = 'reveal';
    payload.revealRemainingMs = room.pause?.phase === 'reveal'
      ? room.pause.remainingMs
      : Math.max(0, (game.revealEndsAt ?? now) - now);
    payload.revealDurationMs = REVEAL_MS;
  } else {
    payload.phase = 'guess';
  }
  if (room.pause) payload.paused = true;
  return payload;
}

function pausedPayload(room) {
  return {
    reason: room.pause.reason,
    questionIndex: room.game?.questionIndex ?? null,
    remainingMs: room.pause.remainingMs
  };
}

/**
 * Ce que l'animateur voit (DR-10) : la réponse de la question en cours. Envoyé à lui
 * seul, jamais diffusé ni dans `room:state`.
 */
function animatorAnswerOf(room) {
  const question = room.questions?.[room.game.questionIndex];
  return {
    questionIndex: room.game.questionIndex,
    answer: question?.answer ?? null,
    aliases: getAcceptedAnswers(room),
    fields: cleanFields(question?.fields),
    guess: guessKeys(question)
  };
}

/** Envoie la réponse à l'animateur connecté, s'il y en a un */
function emitAnimatorAnswer(io, room) {
  if (!room?.game) return;
  for (const player of room.players) {
    if (isAnimator(player) && player.connected && player.socketId) {
      io.to(player.socketId).emit('game:animator-answer', animatorAnswerOf(room));
    }
  }
}

/**
 * Équipes (N-04) : avec des équipes, il en faut au moins deux qui ont des joueurs.
 * Renvoie true (et prévient l'hôte) si le lancement est refusé.
 */
function refuseUnbalancedTeams(socket, room) {
  assignTeams(room);
  if (teamsReady(room)) return false;
  sendError(socket, 'TEAMS_UNBALANCED', 'Il faut au moins deux équipes avec des joueurs');
  return true;
}

/**
 * Le pool d'une partie (F-02) : les questions envoyées par l'hôte s'il en
 * envoie (ancien contrat, gardé pour les tests et les salons maison), sinon
 * celles que le serveur lit lui-même dans la banque, dans les thèmes choisis.
 * Les liens morts (A-08) sont exclus. Le client n'a donc plus besoin de lire
 * la banque, ni ses réponses.
 * Renvoie `{ pool }`, `{ error: [code, message] }`, ou une promesse de
 * l'un des deux quand il faut lire la banque (les cas sans lecture restent
 * synchrones, l'ordre des événements ne change pas).
 */
function resolveQuestionPool(questions, categories, timeLimit, rules) {
  // « Artistes » : que des chansons dont on connaît l'artiste
  const suits = question => !rules.artists || isSongWithArtist(question);
  if (Array.isArray(questions) && questions.length > 0) {
    const pool = questions.filter(suits);
    return pool.length > 0 ? { pool } : { error: ['NO_QUESTIONS', 'Aucune chanson dans cette sélection'] };
  }
  if (!categories) return { error: ['NO_QUESTIONS', 'Aucune question disponible'] };
  return Promise.all([loadQuestions({ recent: true }), loadDeadKeys()]).then(
    ([data, dead]) => {
      const playable = playableQuestions(data, dead).filter(suits);
      const pool = buildPool(playable, categories, timeLimit);
      return pool.length > 0 ? { pool } : { error: ['NO_QUESTIONS', 'Aucune question dans ces thèmes'] };
    },
    error => {
      console.error('[game:start] Banque de questions illisible', error);
      return { error: ['BANK_UNAVAILABLE', 'La banque de questions est illisible pour le moment'] };
    }
  );
}

/**
 * Rangs de tirage pour la difficulté choisie (D-02) : null pour `mixed` (synchrone,
 * l'ordre des événements ne change pas), sinon une promesse. Statistiques illisibles :
 * tirage habituel, journalisé.
 */
function resolveDifficultyRanks(difficulty) {
  if (difficulty !== 'easy' && difficulty !== 'expert') return null;
  return loadExtractStats({ recent: true }).then(
    stats => difficultyRanks(stats, difficulty),
    error => {
      console.error('[game:start] Statistiques d’extraits illisibles : tirage habituel', error);
      return null;
    }
  );
}

/**
 * Durée de la révélation (A-05) : fixe, quel que soit le chrono de la devinette.
 * Réglable par IOZYTEST_REVEAL_MS.
 */
export const REVEAL_MS = (() => {
  const raw = Number(process.env.IOZYTEST_REVEAL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : 8000;
})();

/**
 * Règle « rapidité » : renvoie à ce joueur seul où il en est de ses essais
 * (rejoint ou rechargé en pleine manche). Rien en règle classique.
 */
export function emitGuessState(socket, room) {
  if (!isSpeedRound(room) || !room.game) return;
  const player = findPlayerBySocketId(room, socket.id);
  if (!player) return;
  socket.emit('game:guess-state', guessStateOf(room, player.id));
}

/**
 * Fin de la devinette (chrono écoulé, « Passer » unanime, tout le monde a fini, ou
 * l'hôte) : validation, révélation, puis question suivante après REVEAL_MS.
 * Le seul endroit qui écrit « révélation → suivante » (F-05).
 */
export function endGuessPhase(io, roomCode, room) {
  if (!room?.game || room.gameState !== 'playing') return;
  if (room.game.validatedAnswers?._validated) return;
  // En pause, rien n'avance (F-05)
  if (room.pause) return;
  roomRepository.clearGameTimer(roomCode);

  const validationResult = validateAnswers(room);
  if (validationResult.validated) {
    io.to(roomCode).emit('game:answers-validated', {
      validatedAnswers: validationResult.validatedAnswers,
      correctPlayers: validationResult.correctPlayers.map(p => p.id),
      players: toPublicPlayers(validationResult.players),
      playerAnswers: { ...room.game.answers }, // Réponses des joueurs, publiques maintenant
      validatedFields: validationResult.validatedFields, // Juste/faux par champ (artiste…)
      playerFields: room.game.fieldAnswers || {},
      correctFields: getCorrectFields(room),
      questionIndex: room.game.questionIndex,
      correctAnswer: getCorrectAnswer(room), // Révélée seulement maintenant
      acceptedAnswers: getAcceptedAnswers(room),
      // Règle « rapidité » : points de la manche et instant de la bonne réponse
      ...(validationResult.roundPoints ? { roundPoints: validationResult.roundPoints } : {}),
      ...(validationResult.foundAt ? { foundAt: validationResult.foundAt } : {}),
      // Séries : longueur de chacune, bonus « en feu », séries qui s'éteignent
      streaks: validationResult.streaks,
      streakBonus: validationResult.streakBonus,
      streakEnded: validationResult.streakEnded,
      // Équipes (N-04) : points de l'extrait par équipe et cumul de la partie
      ...(validationResult.teamPoints ? { teamPoints: validationResult.teamPoints, teamScores: validationResult.teamScores } : {})
    });
  }

  resetSkipVotes(room);
  const game = room.game;
  game.revealEndsAt = Date.now() + REVEAL_MS;
  roomRepository.update(roomCode, room);

  io.to(roomCode).emit('game:reveal', {
    questionIndex: game.questionIndex,
    durationMs: REVEAL_MS,
    correctAnswer: getCorrectAnswer(room),
    acceptedAnswers: getAcceptedAnswers(room),
    correctFields: getCorrectFields(room)
  });

  scheduleRevealTimer(io, roomCode, room, REVEAL_MS);
}

/** Fin de la révélation dans `delayMs` (aussi au resume d'une pause) */
function scheduleRevealTimer(io, roomCode, room, delayMs) {
  const game = room.game;
  const revealTimer = setTimeout(safeTimerCallback('reveal', () => {
    const current = roomRepository.get(roomCode);
    // Partie relancée ou question déjà passée entre-temps : rien à faire
    if (!current || current.gameState !== 'playing' || current.game !== game) return;
    advanceQuestion(io, roomCode, current);
  }), delayMs);
  roomRepository.setGameTimer(roomCode, revealTimer);
}

/**
 * Un joueur part ou se déconnecte pendant la devinette : si ceux qui restent ont tous fini
 * (rapidité) ou tous voté « Passer », on révèle sans attendre la fin du chrono.
 */
export function maybeEndGuessPhase(io, roomCode, room) {
  const game = room?.game;
  if (!game || room.gameState !== 'playing' || room.pause || !game.startedAt) return;
  if (game.validatedAnswers?._validated === true) return;
  const connected = playingPlayers(room.players).filter(p => p.connected !== false);
  if (connected.length === 0) return;
  const allVoted = connected.every(p => game.skipVotes?.has(p.id));
  if (allVoted || everyoneDone(room)) endGuessPhase(io, roomCode, room);
}

export function advanceQuestion(io, roomCode, room) {
  if (!room || room.gameState !== 'playing') return;
  if (room.pause) return;
  roomRepository.clearGameTimer(roomCode);
  resetSkipVotes(room);

  // « Le dernier choisit » : la révélation se prolonge le temps du choix ; au bout, le hasard
  if (room.game?.themePick) {
    applyThemePick(room);
  } else if (startThemePick(room)) {
    const { durationMs } = room.game.themePick;
    room.game.revealEndsAt = Date.now() + durationMs;
    roomRepository.update(roomCode, room);
    scheduleRevealTimer(io, roomCode, room, durationMs);
    broadcastRoomState(io, roomCode, room);
    return;
  }

  const result = nextQuestion(room);
  if (!result) return;
  roomRepository.update(roomCode, result.room);

  if (result.isFinished) {
    // Mémoire (phase 7) : l'id de la soirée existe avant game:end, l'écriture suit
    rememberFinishedGame(result.room);
    awardProgress(io, result.room, result.teams || []);
    room.finalPlayers = toPublicPlayers(result.players);
    broadcastRoomState(io, roomCode, result.room);
    io.to(roomCode).emit('game:end', {
      players: room.finalPlayers,
      // Ce que la partie laisse : les extraits (A-04) et la soirée (N-07)
      recap: result.room.lastRecap,
      evening: getPublicEvening(result.room),
      // Équipes (N-04) : classement des équipes qui ont des membres
      ...(result.teams?.length > 0 ? { teams: result.teams } : {})
    });
    return;
  }

  // La nouvelle question attend que les joueurs soient prêts (game:ready)
  io.to(roomCode).emit('game:next', {
    currentQuestion: toPublicQuestion(result.currentQuestion),
    questions: toPublicQuestions(result.room.questions),
    questionIndex: result.questionIndex,
    durationMs: result.room.game.durationMs
  });
  broadcastRoomState(io, roomCode, result.room);
}

/**
 * Programme la fin de la devinette de la question en cours (après le « go »)
 */
function scheduleNextQuestionTimer(io, roomCode, room) {
  if (!room || !room.game || room.gameState !== 'playing') return;
  // Ne programmer le timer que si startedAt est défini (après le "go")
  if (!room.game.startedAt) return;

  const game = room.game;
  const timeRemaining = Math.max(0, game.durationMs - (Date.now() - game.startedAt));
  const timer = setTimeout(safeTimerCallback('scheduleNextQuestionTimer:guess', () => {
    const current = roomRepository.get(roomCode);
    if (!current || current.gameState !== 'playing' || current.game !== game) return;
    endGuessPhase(io, roomCode, current);
  }), timeRemaining);
  roomRepository.setGameTimer(roomCode, timer);
}

/**
 * Attente plafonnée (F-03) : la manche part quand tous les joueurs connectés
 * sont prêts, ou READY_WAIT_MS après le premier prêt. Un téléphone lent ou une
 * vidéo qui ne charge pas sur un appareil ne fige plus toute la salle.
 * Réglable par IOZYTEST_READY_WAIT_MS (0 = attendre tout le monde, comme avant).
 */
export const READY_WAIT_MS = (() => {
  const raw = Number(process.env.IOZYTEST_READY_WAIT_MS);
  return Number.isFinite(raw) && raw >= 0 ? raw : 8000;
})();

/**
 * Planifie le « go » de la question courante quand tous les joueurs connectés sont prêts,
 * ou quand l'attente plafonnée expire (`force`).
 * Appelé sur game:ready, et quand un joueur part ou se déconnecte (sinon les autres
 * attendraient un joueur qui ne répondra plus).
 * Renvoie true si le « go » vient d'être planifié.
 */
export function maybeStartQuestion(io, roomCode, room, { force = false, readyWaitMs = READY_WAIT_MS } = {}) {
  if (!room?.game || room.gameState !== 'playing' || room.game.goAt) return false;
  if (!(room.game.readyPlayers instanceof Set)) return false;
  // En pause, le départ attend le resume (F-05)
  if (room.pause) return false;

  // Joueurs connectés (sans l'animateur) et écran connecté (N-03, DR-10)
  const { allReady, someoneReady } = readyStatus(room);
  if (!allReady && !(force && someoneReady)) {
    armReadyWait(io, roomCode, room, readyWaitMs);
    return false;
  }

  // Départ 1 s après le « go », et jamais avant la fin de la transition entre questions
  // (les clients chargent l'extrait pendant ce temps)
  const now = Date.now();
  const goAt = Math.max(now + GO_LEAD_MS, room.game.transitionUntil || 0);
  room.game.goAt = goAt;
  roomRepository.update(roomCode, room);

  const emitGo = () => {
    const current = roomRepository.get(roomCode);
    // Question changée, partie finie ou relancée entre-temps : ce « go » est périmé
    if (!current?.game || current.gameState !== 'playing' || current.game.goAt !== goAt) return;
    if (current.pause) return;
    // Réponses déjà validées pour cette question : ne pas relancer un chrono qui les validerait à nouveau
    if (current.game.validatedAnswers?._validated) return;
    // Le chrono serveur part maintenant (startedAt), pas pendant la transition
    current.game.startedAt = goAt;
    console.log('[game:ready] ✅ Départ de la manche, envoi de game:go', { roomCode, goAt, force });
    roomRepository.update(roomCode, current);
    scheduleNextQuestionTimer(io, roomCode, current);
    broadcastRoomState(io, roomCode, current);
    io.to(roomCode).emit('game:go', {
      goAt: goAt,
      startedAt: goAt,
      durationMs: current.game.durationMs,
      serverTime: Date.now()
    });
    // Les retardataires (extrait pas encore chargé) partent avec le même chrono que les
    // autres : leur échéance est celle de la salle, pas « maintenant + durée » (F-03)
    const now = Date.now();
    const lateSync = {
      startedAt: goAt,
      durationMs: current.game.durationMs,
      timeRemainingMs: Math.max(0, goAt + current.game.durationMs - now),
      serverTime: now,
      questionIndex: current.game.questionIndex
    };
    for (const player of current.players) {
      if (!player.connected || !player.socketId || current.game.readyPlayers.has(player.id)) continue;
      io.to(player.socketId).emit('game:sync', lateSync);
    }
    // L'écran en retard rattrape aussi le chrono de la salle
    if (current.screen?.connected && current.screen.socketId && current.game.screenReady !== true) {
      io.to(current.screen.socketId).emit('game:sync', lateSync);
    }
    // L'animateur lit la réponse pendant que la salle cherche (DR-10)
    emitAnimatorAnswer(io, current);
  };

  const delay = goAt - GO_LEAD_MS - now;
  if (delay > 0) {
    broadcastRoomState(io, roomCode, room);
    setTimeout(safeTimerCallback('game:ready:go', emitGo), delay);
  } else {
    emitGo();
  }
  return true;
}

/**
 * Pose, une fois par question, le minuteur de l'attente plafonnée : il part au
 * premier joueur prêt. À l'échéance, si la question attend toujours, la manche part.
 */
function armReadyWait(io, roomCode, room, readyWaitMs) {
  const game = room.game;
  if (!readyWaitMs || game.readyWaitIndex === game.questionIndex) return;
  if (!readyStatus(room).someoneReady) return;
  // Avec une télé, elle seule a le son : partir sans elle ne sert à personne, on l'attend plus
  if (room.screen?.connected) readyWaitMs *= 2;
  const questionIndex = game.questionIndex;
  game.readyWaitIndex = questionIndex;
  // Une pause périme ce minuteur (F-05) : le resume en pose un neuf
  const seq = (game.readyWaitSeq ?? 0) + 1;
  game.readyWaitSeq = seq;
  game.readyDeadlineAt = Date.now() + readyWaitMs;
  roomRepository.update(roomCode, room);
  const timer = setTimeout(safeTimerCallback('game:ready:wait', () => {
    const current = roomRepository.get(roomCode);
    // Même partie, même question, toujours en attente : on part sans les retardataires
    if (current?.game !== game || game.questionIndex !== questionIndex || game.goAt) return;
    if (game.validatedAnswers?._validated || game.readyWaitSeq !== seq || current.pause) return;
    console.log('[game:ready] ⏱️ Attente plafonnée écoulée, départ sans les retardataires', { roomCode, questionIndex });
    // Le premier prêt a pu se couper : le prochain relancera l'attente
    game.readyWaitIndex = null;
    maybeStartQuestion(io, roomCode, current, { force: true });
  }), readyWaitMs);
  // Ne retient pas le processus (arrêt du serveur, fin des tests)
  timer.unref?.();
}

/**
 * Met la partie en pause (F-05) : le minuteur de la phase en cours (attente du « go »,
 * devinette ou révélation) est annulé et son temps restant gardé. Raison `host` ou
 * `screen-lost` ; une pause de l'hôte devient `screen-lost` si l'écran tombe ensuite.
 * Renvoie true si quelque chose a changé.
 */
export function pauseGame(io, roomCode, room, reason) {
  if (!room?.game || room.gameState !== 'playing') return false;
  if (room.pause) {
    if (room.pause.reason === reason || reason !== 'screen-lost') return false;
    room.pause.reason = reason;
  } else {
    const game = room.game;
    const now = Date.now();
    let phase;
    let remainingMs;
    if (game.validatedAnswers?._validated) {
      phase = 'reveal';
      remainingMs = Math.max(0, (game.revealEndsAt ?? now) - now);
    } else if (game.startedAt) {
      phase = 'guess';
      remainingMs = Math.max(0, game.startedAt + game.durationMs - now);
    } else {
      // Avant le « go » : on oublie un départ planifié, le resume le relancera
      phase = 'waiting';
      remainingMs = game.durationMs;
      game.goAt = null;
      game.readyWaitIndex = null;
      game.readyWaitSeq = (game.readyWaitSeq ?? 0) + 1;
    }
    roomRepository.clearGameTimer(roomCode);
    room.pause = { reason, since: now, phase, remainingMs };
  }
  room.updatedAt = Date.now();
  roomRepository.update(roomCode, room);
  io.to(roomCode).emit('game:paused', pausedPayload(room));
  broadcastRoomState(io, roomCode, room);
  return true;
}

/**
 * Reprend la partie (F-05) : le minuteur repart avec le temps restant, et l'instant de
 * départ de la phase est recalé (le temps passé en pause ne compte pas, points compris).
 */
export function resumeGame(io, roomCode, room) {
  if (!room?.game || room.gameState !== 'playing' || !room.pause) return false;
  const { phase, remainingMs } = room.pause;
  const game = room.game;
  const now = Date.now();
  room.pause = null;

  if (phase === 'guess') {
    game.startedAt = now + remainingMs - game.durationMs;
    roomRepository.update(roomCode, room);
    scheduleNextQuestionTimer(io, roomCode, room);
  } else if (phase === 'reveal') {
    game.revealEndsAt = now + remainingMs;
    roomRepository.update(roomCode, room);
    scheduleRevealTimer(io, roomCode, room, remainingMs);
  }

  io.to(roomCode).emit('game:resumed', { questionIndex: game.questionIndex, remainingMs });
  if (game.startedAt) {
    io.to(roomCode).emit('game:sync', buildSyncPayload(room));
  }
  if (phase === 'waiting') {
    roomRepository.update(roomCode, room);
    // Attente du « go » relancée normalement
    if (maybeStartQuestion(io, roomCode, room)) return true;
  }
  broadcastRoomState(io, roomCode, room);
  // Le dernier qui cherchait a pu partir pendant la pause
  maybeEndGuessPhase(io, roomCode, room);
  return true;
}

export function setupGameHandlers(socket, io) {
  socket.on('game:start', withPayload(socket, 'game:start', async ({ roomCode, questions: sent, defaultTimeLimit, questionCount, categories, rules, difficulty }) => {
    // En ligne, seule la banque du serveur : un hôte ferait sinon ouvrir n'importe quelle adresse aux autres
    const questions = process.env.NODE_ENV === 'production' ? null : sent;
    if (!isValidRoomCode(roomCode) || (questions != null && !isValidQuestionList(questions)) || !isValidCategories(categories) || (rules != null && normalizeRules(rules) === null) || (difficulty !== undefined && !isValidDifficulty(difficulty))) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon non trouvé');
      return;
    }
    
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l\'hôte peut démarrer la partie');
      return;
    }

    // Thèmes cochés dans le salon, sinon ceux de room:create (invité devenu hôte)
    const chosenCategories = normalizeCategoryList(categories) ?? normalizeCategoryList(room.categories);
    const timeLimit = normalizeTimeLimit(defaultTimeLimit, room.defaultTimeLimit);
    // Règles du salon : celles envoyées, sinon celles réglées dans le salon, sinon la
    // règle classique (un client d'avant n'envoie pas de règles)
    const chosenRules = normalizeRules(rules, room.rules ?? CLASSIC_RULES);
    let resolved = resolveQuestionPool(questions, chosenCategories, timeLimit, chosenRules);
    if (resolved instanceof Promise) {
      resolved = await resolved;
      // La banque a été lue pendant que le salon pouvait changer : revérifier
      if (roomRepository.get(roomCode) !== room || !isHost(room, socket.id)) return;
    }
    if (resolved.error) {
      sendError(socket, ...resolved.error);
      return;
    }
    // Difficulté (D-02) : celle envoyée remplace le réglage du salon
    if (difficulty !== undefined) room.difficulty = difficulty;
    let ranks = resolveDifficultyRanks(room.difficulty);
    if (ranks instanceof Promise) {
      ranks = await ranks;
      if (roomRepository.get(roomCode) !== room || !isHost(room, socket.id)) return;
    }
    room.difficultyRanks = ranks;
    // Équipes (N-04) : au moins deux équipes avec des joueurs
    if (refuseUnbalancedTeams(socket, room)) return;

    // Nettoyer les timers précédents
    roomRepository.clearGameTimer(roomCode);

    // Le serveur tire `questionCount` questions au hasard dans le pool
    // startTime conservé tel quel s'il est valide (diffusé aux clients, comme mediaUrl)
    room.rules = chosenRules;
    startGame(room, sanitizeQuestionsFields(sanitizeQuestionsStartTime(resolved.pool)), timeLimit, normalizeQuestionCount(questionCount));
    // Thèmes choisis dans le salon après sa création : ils remplacent ceux de room:create
    // (pré-remplissage de « Changer les thèmes » en fin de partie).
    if (chosenCategories) {
      room.categories = chosenCategories;
    }
    roomRepository.update(roomCode, room);
    
    // Envoyer l'état de démarrage (sans startedAt, sera défini au "go")
    const gameStartedData = {
      currentQuestion: toPublicQuestion(room.questions[0]),
      questions: toPublicQuestions(room.questions),
      questionIndex: 0,
      players: toPublicPlayers(room.players),
      defaultTimeLimit: room.defaultTimeLimit,
      durationMs: room.game.durationMs,
      rules: room.rules ?? null
    };
    
    broadcastRoomState(io, roomCode, room);
    io.to(roomCode).emit('game:start', gameStartedData);
    
    // Pas de timeout de sécurité - on attend vraiment que tous les joueurs soient prêts
  }));

  socket.on('game:restart', withPayload(socket, 'game:restart', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    
    if (!room) {
      sendError(socket, 'ROOM_NOT_FOUND', 'Salon non trouvé');
      return;
    }
    
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l\'hôte peut relancer la partie');
      return;
    }
    
    if (!room.questions || room.questions.length === 0) {
      sendError(socket, 'NO_QUESTIONS', 'Aucune question disponible');
      return;
    }
    // Équipes (N-04) : au moins deux équipes avec des joueurs
    if (refuseUnbalancedTeams(socket, room)) return;

    // Nettoyer les timers précédents
    roomRepository.clearGameTimer(roomCode);
    
    // Nouveau tirage dans le pool conservé depuis game:start (voir restartGame)
    restartGame(room);
    roomRepository.update(roomCode, room);
    
    const gameStartedData = {
      currentQuestion: toPublicQuestion(room.questions[0]),
      questions: toPublicQuestions(room.questions),
      questionIndex: 0,
      players: toPublicPlayers(room.players),
      defaultTimeLimit: room.defaultTimeLimit,
      durationMs: room.game.durationMs,
      rules: room.rules ?? null
    };
    
    broadcastRoomState(io, roomCode, room);
    io.to(roomCode).emit('game:start', gameStartedData);
  }));

  socket.on('game:get-state', withPayload(socket, 'game:get-state', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    
    // Un joueur retiré garde son code : sans ceci il suivrait encore la partie
    if (!room || !(findPlayerBySocketId(room, socket.id) || isScreenSocket(room, socket.id))) {
      return;
    }

    const gameState = getGameState(room);

    if (gameState.gameState === 'playing') {
      syncPlayerToGame(socket, room);
    }
    // Après game:start, qui remet à zéro les points de la manche côté client
    socket.emit('room:state', getRoomState(room));
  }));

  socket.on('game:ready', withPayload(socket, 'game:ready', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room?.game) {
      return;
    }

    // L'écran de salon (N-03) : la salle attend aussi qu'il ait chargé l'extrait
    if (isScreenSocket(room, socket.id)) {
      room.game.screenReady = true;
      roomRepository.update(roomCode, room);
      if (!maybeStartQuestion(io, roomCode, room)) {
        broadcastRoomState(io, roomCode, room);
      }
      return;
    }

    const player = findPlayerBySocketId(room, socket.id);
    if (!player) {
      return;
    }

    if (!(room.game.readyPlayers instanceof Set)) {
      room.game.readyPlayers = new Set();
    }
    room.game.readyPlayers.add(player.id);
    
    roomRepository.update(roomCode, room);
    
    if (!maybeStartQuestion(io, roomCode, room)) {
      broadcastRoomState(io, roomCode, room);
    }
  }));

  socket.on('game:answer', withPayload(socket, 'game:answer', ({ roomCode, answer, fields, questionIndex, extract }) => {
    // Réponse principale et/ou champs à deviner (artiste…) : au moins l'un des deux
    const safeAnswer = answer === undefined ? undefined : normalizeAnswerInput(answer);
    const safeFields = fields === undefined ? undefined : normalizeFieldAnswers(fields, LIMITS.ANSWER_MAX);
    if (
      !isValidRoomCode(roomCode)
      || safeAnswer === null
      || safeFields === null
      || (safeAnswer === undefined && safeFields === undefined)
      || (questionIndex !== undefined && !Number.isInteger(questionIndex))
    ) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room || room.pause) return;
    // Renvoyée au retour d'une coupure alors que la salle est déjà à l'extrait suivant
    if (questionIndex !== undefined && questionIndex !== room.game?.questionIndex) return;
    // … ou à une autre partie, au même rang
    if (extract !== undefined && extract !== questionKey(room.questions?.[room.currentQuestionIndex])) return;

    const player = findPlayerBySocketId(room, socket.id);
    // L'animateur ne joue pas (DR-10)
    if (!player || isAnimator(player)) return;

    // Stocker la réponse sans la valider (validation à la fin du guess)
    const result = storeAnswer(room, socket.id, safeAnswer, safeFields);
    
    if (!result.isValid) return;

    roomRepository.update(roomCode, room);

    // Accusé de réception pour le joueur ; la salle (places, télé, animateur) voit qui a
    // répondu, jamais quoi
    io.to(roomCode).emit('game:answer-stored', {
      playerId: player.id,
      answered: hasAnswered(room.game, player.id),
    });
    // « Quatre choix » : tout le monde a choisi, rien ne changera plus
    maybeEndGuessPhase(io, roomCode, room);
  }));

  // Règle « rapidité » (A-01) : chaque essai est jugé tout de suite, par le serveur
  socket.on('game:guess', withPayload(socket, 'game:guess', ({ roomCode, text, field }) => {
    const safeText = normalizeAnswerInput(text);
    if (
      !isValidRoomCode(roomCode)
      || safeText === null
      || (field != null && (typeof field !== 'string' || !FIELD_KEY_RE.test(field)))
    ) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room?.game || room.pause) return;
    const player = findPlayerBySocketId(room, socket.id);
    if (!player || isAnimator(player)) return;

    const questionIndex = room.game.questionIndex;
    const result = submitGuess(room, player.id, safeText, field ?? null);
    roomRepository.update(roomCode, room);
    socket.emit('game:guess-result', { questionIndex, field: field ?? null, ...result });
    if (!result.ok) return;

    if (result.correct) {
      // Aux autres : qui a trouvé, jamais quoi
      io.to(roomCode).emit('game:player-found', { playerId: player.id, field: field ?? null, questionIndex });
    }
    // Tout le monde a trouvé ou n'a plus d'essai : pas la peine d'attendre le chrono
    if (everyoneDone(room)) {
      endGuessPhase(io, roomCode, room);
    }
  }));

  // Le lecteur d'un joueur n'arrive pas à lire l'extrait (A-08) : signalé à l'éditeur,
  // une fois par joueur et par question ; une room ou une question inconnue est ignorée
  socket.on('game:media-error', withPayload(socket, 'game:media-error', async ({ roomCode, questionIndex }) => {
    if (!isValidRoomCode(roomCode) || !Number.isInteger(questionIndex) || questionIndex < 0) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    // Seulement l'extrait en cours : sinon un joueur ferait signaler toute la partie
    const question = questionIndex === room?.currentQuestionIndex ? room.questions?.[questionIndex] : null;
    const player = room ? findPlayerBySocketId(room, socket.id) : null;
    const key = questionKey(question);
    if (!question || !player || !key) return;
    room.mediaErrorReports ??= new Set();
    const reportId = `${key}|${player.id}`;
    if (room.mediaErrorReports.has(reportId)) return;
    room.mediaErrorReports.add(reportId);
    await recordMediaReport(key);
  }));

  // Drapeau d'un éditeur ou d'un admin, dès que la réponse est montrée et jusqu'à la partie
  // suivante : ce qui est faux (`fault`) et sa correction (`value`), facultatifs. Compté une fois
  // par joueur et par extrait.
  socket.on('game:flag-extract', withPayload(socket, 'game:flag-extract', async ({ roomCode, questionIndex, fault, value }) => {
    if (!isValidRoomCode(roomCode) || !Number.isInteger(questionIndex) || questionIndex < 0 ||
      (value !== undefined && typeof value !== 'string')) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    const player = room ? findPlayerBySocketId(room, socket.id) : null;
    const played = room?.roundHistory?.some(round => round.questionIndex === questionIndex);
    const question = played ? room.questions?.[questionIndex] : null;
    const key = questionKey(question);
    if (!player?.accountId || !key) return;
    if (fault !== undefined && !['answer', 'sound'].includes(fault) && !Object.hasOwn(cleanFields(question.fields), fault)) {
      sendInvalidPayload(socket);
      return;
    }
    if (!isEditor(await findAccountById(player.accountId))) return;
    room.flaggedExtracts ??= new Set();
    const flagId = `${key}|${player.id}`;
    const counted = !room.flaggedExtracts.has(flagId);
    if (!counted && !fault) return;
    room.flaggedExtracts.add(flagId);
    await recordFlag(key, { counted, fault, value: value?.replace(/\p{C}+/gu, ' ').trim().slice(0, LIMITS.ANSWER_MAX) });
  }));

  // Réaction en direct : la salle voit le personnage du joueur la jouer
  socket.on('game:chat', withPayload(socket, 'game:chat', ({ roomCode, text }) => {
    const message = normalizeChatMessage(text);
    if (!isValidRoomCode(roomCode) || !message) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    const player = room ? findPlayerBySocketId(room, socket.id) : null;
    if (!tryChat(room, player)) return;
    io.to(roomCode).emit('game:chat', { playerId: player.id, text: message });
  }));

  socket.on('game:skip-vote', withPayload(socket, 'game:skip-vote', ({ roomCode, questionIndex, phase }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) {
      return;
    }

    // Vérifier que la partie est toujours en cours, et pas en pause (F-05)
    if (room.gameState !== 'playing' || room.pause || room.game?.themePick) {
      return;
    }
    // « Passer » parti juste avant la révélation : arrivé après, il vaudrait « Suivant »
    // et sauterait la réponse (même chose d'un extrait à l'autre)
    const currentPhase = room.game?.validatedAnswers?._validated === true ? 'reveal' : 'guess';
    if (questionIndex !== undefined && questionIndex !== room.game?.questionIndex) return;
    if (phase !== undefined && phase !== currentPhase) return;

    const player = findPlayerBySocketId(room, socket.id);
    // L'animateur ne vote pas (DR-10)
    if (!player || isAnimator(player)) {
      return;
    }


    const result = voteSkip(room, socket.id);
    
    if (!result.voted) {
      return;
    }

    roomRepository.update(roomCode, room);


    // Informer tous les clients du vote
    io.to(roomCode).emit('game:skip-vote-updated', {
      playerId: player.id,
      skipVotes: result.skipVotes,
      allPlayersVoted: result.allPlayersVoted
    });

    if (!result.decided) return;
    if (room.game?.validatedAnswers?._validated === true) {
      // Révélation : « Suivant » à la majorité, ou décidé par l'hôte
      advanceQuestion(io, roomCode, room);
    } else {
      // Devinette : tout le monde passe, on révèle
      endGuessPhase(io, roomCode, room);
    }
  }));

  socket.on('game:next', withPayload(socket, 'game:next', ({ roomCode, questionIndex }) => {
    if (!isValidRoomCode(roomCode) || (questionIndex !== undefined && (!Number.isInteger(questionIndex) || questionIndex < 0))) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) return;

    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l\'hôte peut passer à la question suivante');
      return;
    }
    if (room.gameState !== 'playing' || !room.game || room.pause || room.game.themePick) return;
    // Double clic : le second « Suivant » vise une question déjà passée, il ne saute rien
    if (questionIndex !== undefined && questionIndex !== room.game.questionIndex) return;

    // Question suivante tout de suite, quelle que soit la règle (outil d'hôte et
    // d'animateur ; à la révélation, le « Suivant » d'un hôte joueur peut aussi passer
    // par game:skip-vote, où sa voix décide)
    advanceQuestion(io, roomCode, room);
  }));

  // « Le dernier choisit » : son thème, et la partie repart
  socket.on('game:pick-theme', withPayload(socket, 'game:pick-theme', ({ roomCode, theme }) => {
    if (!isValidRoomCode(roomCode) || typeof theme !== 'string') {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (room?.gameState !== 'playing' || room.pause) return;
    const player = findPlayerBySocketId(room, socket.id);
    if (!player || player.id !== room.game?.themePick?.playerId) return;
    if (!applyThemePick(room, theme)) return;
    advanceQuestion(io, roomCode, room);
  }));

  // Pause de l'hôte (F-05)
  socket.on('game:pause', withPayload(socket, 'game:pause', ({ roomCode }) => {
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
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte met la partie en pause');
      return;
    }
    if (room.gameState !== 'playing' || !room.game || room.pause) return;
    pauseGame(io, roomCode, room, 'host');
  }));

  // Reprise (F-05) : refusée tant que l'écran perdu n'est pas revenu (ou retiré)
  socket.on('game:resume', withPayload(socket, 'game:resume', ({ roomCode }) => {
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
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte reprend la partie');
      return;
    }
    if (!room.pause) return;
    if (room.pause.reason === 'screen-lost' && room.screen && !room.screen.connected) {
      sendError(socket, 'SCREEN_LOST', 'L’écran n’est pas revenu : reconnecte-le ou continue sans écran.');
      return;
    }
    resumeGame(io, roomCode, room);
  }));

  // Révéler tout de suite (DR-10) : même chemin que la fin du chrono
  socket.on('game:reveal-now', withPayload(socket, 'game:reveal-now', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }
    const room = roomRepository.get(roomCode);
    if (!room) return;
    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l’hôte révèle la réponse');
      return;
    }
    if (room.gameState !== 'playing' || !room.game || room.pause) return;
    if (!room.game.startedAt || room.game.validatedAnswers?._validated) return;
    endGuessPhase(io, roomCode, room);
  }));
}

