/**
 * Gestionnaires d'événements Socket.io pour le jeu
 */

import { isHost, getRoomState, findPlayerBySocketId, toPublicPlayers, toPublicQuestion, toPublicQuestions } from '../domain/room.js';
import { startGame, restartGameWithCategories, restartGame, checkAnswer, storeAnswer, validateAnswers, voteSkip, resetSkipVotes, nextQuestion, getGameState, getCorrectAnswer, getCorrectFields } from '../domain/game.js';
import { sanitizeQuestionsStartTime } from '../domain/questionMedia.js';
import { sanitizeQuestionsFields, normalizeFieldAnswers } from '../domain/questionFields.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { loadQuestions } from '../infrastructure/questionRepository.js';
import { buildPool, normalizeCategoryList, playableQuestions } from '../domain/bank.js';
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

/**
 * Envoie l'état de la room à tous les clients
 */
function broadcastRoomState(io, roomCode, room) {
  const state = getRoomState(room);
  if (state) {
    io.to(roomCode).emit('room:state', state);
  }
}

// Avance du signal « go » sur le départ effectif du chrono (ms)
const GO_LEAD_MS = 1000;

/**
 * Synchronise un joueur qui rejoint une partie en cours
 */
function syncPlayerToGame(socket, room) {
  if (room.gameState !== 'playing' || !room.game) {
    return;
  }

  const gameStartData = {
    currentQuestion: toPublicQuestion(room.questions[room.game.questionIndex]),
    questions: toPublicQuestions(room.questions),
    questionIndex: room.game.questionIndex,
    players: toPublicPlayers(room.players),
    defaultTimeLimit: room.defaultTimeLimit,
    durationMs: room.game.durationMs
  };
  socket.emit('game:start', gameStartData);

  // Si la partie a déjà démarré, synchroniser directement avec le temps restant
  if (room.game.startedAt && room.game.durationMs) {
    const now = Date.now();
    const elapsed = now - room.game.startedAt;
    const timeRemainingMs = Math.max(0, room.game.durationMs - elapsed);

    socket.emit('game:sync', {
      startedAt: room.game.startedAt,
      durationMs: room.game.durationMs,
      timeRemainingMs,
      serverTime: now,
      questionIndex: room.game.questionIndex
    });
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
}

/**
 * Envoie une erreur standardisée
 */
function sendError(socket, code, message) {
  socket.emit('error', { code, message });
}

/**
 * Le pool d'une partie (F-02) : les questions envoyées par l'hôte s'il en
 * envoie (ancien contrat, gardé pour les tests et les salons maison), sinon
 * celles que le serveur lit lui-même dans la banque pour les thèmes choisis.
 * Le client n'a donc plus besoin de lire la banque, ni ses réponses.
 * Renvoie `{ pool }`, `{ error: [code, message] }`, ou une promesse de l'un
 * des deux quand il faut lire la banque (les cas sans lecture restent
 * synchrones, l'ordre des événements ne change pas).
 */
function resolveQuestionPool(questions, categories, timeLimit) {
  if (Array.isArray(questions) && questions.length > 0) return { pool: questions };
  if (!categories) return { error: ['NO_QUESTIONS', 'Aucune question disponible'] };
  return loadQuestions().then(
    data => {
      const pool = buildPool(playableQuestions(data), categories, timeLimit);
      return pool.length > 0 ? { pool } : { error: ['NO_QUESTIONS', 'Aucune question dans ces thèmes'] };
    },
    error => {
      console.error('[game:start] Banque de questions illisible', error);
      return { error: ['BANK_UNAVAILABLE', 'La banque de questions est illisible pour le moment'] };
    }
  );
}

/**
 * Programme le timer automatique pour passer à la question suivante
 */
function scheduleNextQuestionTimer(io, roomCode, room) {
  if (!room || !room.game || room.gameState !== 'playing') return;
  
  // Ne programmer le timer que si startedAt est défini (après le "go")
  if (!room.game.startedAt) return;

  // Calculer le temps restant à partir de startedAt
  const now = Date.now();
  const elapsed = now - room.game.startedAt;
  const timeRemaining = Math.max(0, room.game.durationMs - elapsed);
  
  console.log('[scheduleNextQuestionTimer] Programmation du timer', {
    roomCode,
    startedAt: room.game.startedAt,
    now,
    elapsed,
    durationMs: room.game.durationMs,
    timeRemaining
  });

    const timer = setTimeout(safeTimerCallback('scheduleNextQuestionTimer:guess', () => {
    const currentRoom = roomRepository.get(roomCode);
    if (!currentRoom || currentRoom.gameState !== 'playing') return;
    
    console.log('[scheduleNextQuestionTimer] Phase guess terminée, validation des réponses et démarrage de la phase reveal', {
      roomCode,
      currentQuestionIndex: currentRoom.game.questionIndex
    });
    
    // Valider toutes les réponses stockées
    const validationResult = validateAnswers(currentRoom);
    if (validationResult.validated) {
      roomRepository.update(roomCode, currentRoom);
      
      // Envoyer les résultats de validation à tous les clients avec les réponses
      const playerAnswers = {};
      for (const [playerId, answer] of Object.entries(currentRoom.game.answers)) {
        playerAnswers[playerId] = answer;
      }
      
      io.to(roomCode).emit('game:answers-validated', {
        validatedAnswers: validationResult.validatedAnswers,
        correctPlayers: validationResult.correctPlayers.map(p => p.id),
        players: toPublicPlayers(validationResult.players),
        playerAnswers: playerAnswers, // Envoyer les réponses des joueurs
        validatedFields: validationResult.validatedFields, // Juste/faux par champ (artiste…)
        playerFields: currentRoom.game.fieldAnswers || {},
        correctFields: getCorrectFields(currentRoom),
        questionIndex: currentRoom.game.questionIndex,
        correctAnswer: getCorrectAnswer(currentRoom) // Révélée seulement maintenant
      });
    }
    
    // Réinitialiser les votes skip pour la phase reveal
    resetSkipVotes(currentRoom);
    roomRepository.update(roomCode, currentRoom);
    
    // Envoyer un événement pour indiquer que la phase reveal commence
    // Les clients démarrent immédiatement à la réception
    io.to(roomCode).emit('game:reveal', {
      questionIndex: currentRoom.game.questionIndex,
      durationMs: currentRoom.game.durationMs,
      correctAnswer: getCorrectAnswer(currentRoom),
      correctFields: getCorrectFields(currentRoom)
    });
    
    // Attendre la durée de la phase reveal (même durée que le guess) avant de passer à la question suivante
    console.log('[scheduleNextQuestionTimer] Phase reveal - durée:', {
      roomCode,
      durationMs: currentRoom.game.durationMs,
      durationSeconds: currentRoom.game.durationMs / 1000,
      defaultTimeLimit: currentRoom.defaultTimeLimit
    });
    
    const revealTimer = setTimeout(safeTimerCallback('scheduleNextQuestionTimer:reveal', () => {
      const revealRoom = roomRepository.get(roomCode);
      if (!revealRoom || revealRoom.gameState !== 'playing') return;
      
      console.log('[scheduleNextQuestionTimer] Phase reveal terminée, passage à la question suivante', {
        roomCode,
        currentQuestionIndex: revealRoom.game.questionIndex
      });
      
      const result = nextQuestion(revealRoom);
      if (!result) return;

      roomRepository.update(roomCode, result.room);
      roomRepository.clearGameTimer(roomCode);

      if (result.isFinished) {
        broadcastRoomState(io, roomCode, result.room);
        io.to(roomCode).emit('game:end', {
          players: toPublicPlayers(result.players)
        });
      } else {
        // Réinitialiser readyPlayers et votes skip pour la nouvelle question
        result.room.game.readyPlayers = new Set();
        result.room.game.goAt = null;
        result.room.game.startedAt = null;
        resetSkipVotes(result.room);
        
        roomRepository.update(roomCode, result.room);
        
        // Pas de timeout de sécurité - on attend vraiment que tous soient prêts pour la nouvelle question
        
        // Envoyer d'abord game:next, puis room:state pour synchroniser tous les clients
        io.to(roomCode).emit('game:next', {
          currentQuestion: toPublicQuestion(result.currentQuestion),
          questions: toPublicQuestions(result.room.questions),
          questionIndex: result.questionIndex,
          durationMs: result.room.game.durationMs
          // startedAt sera défini au moment du "go"
        });
        
        // Ensuite envoyer room:state pour forcer la synchronisation
        broadcastRoomState(io, roomCode, result.room);
        
        // Ne pas programmer le timer maintenant, attendre que tous soient prêts
      }
    }), room.game.durationMs); // Durée de la phase reveal (même durée que le guess)
    
    // Sauvegarder le timer de reveal (remplace le timer initial qui vient de se terminer)
    roomRepository.setGameTimer(roomCode, revealTimer);
  }), timeRemaining);
  
  // Sauvegarder le timer initial (pour la phase guess)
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

  const connectedPlayers = room.players.filter(p => p.connected);
  const allReady = connectedPlayers.length > 0 &&
                   connectedPlayers.every(p => room.game.readyPlayers.has(p.id));
  const someoneReady = connectedPlayers.some(p => room.game.readyPlayers.has(p.id));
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
    for (const player of current.players) {
      if (!player.connected || !player.socketId || current.game.readyPlayers.has(player.id)) continue;
      io.to(player.socketId).emit('game:sync', {
        startedAt: goAt,
        durationMs: current.game.durationMs,
        timeRemainingMs: Math.max(0, goAt + current.game.durationMs - now),
        serverTime: now,
        questionIndex: current.game.questionIndex
      });
    }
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
  if (!room.players.some(p => p.connected && game.readyPlayers.has(p.id))) return;
  const questionIndex = game.questionIndex;
  game.readyWaitIndex = questionIndex;
  game.readyDeadlineAt = Date.now() + readyWaitMs;
  roomRepository.update(roomCode, room);
  const timer = setTimeout(safeTimerCallback('game:ready:wait', () => {
    const current = roomRepository.get(roomCode);
    // Même partie, même question, toujours en attente : on part sans les retardataires
    if (current?.game !== game || game.questionIndex !== questionIndex || game.goAt) return;
    if (game.validatedAnswers?._validated) return;
    console.log('[game:ready] ⏱️ Attente plafonnée écoulée, départ sans les retardataires', { roomCode, questionIndex });
    maybeStartQuestion(io, roomCode, current, { force: true, readyWaitMs });
  }), readyWaitMs);
  // Ne retient pas le processus (arrêt du serveur, fin des tests)
  timer.unref?.();
}

export function setupGameHandlers(socket, io) {
  socket.on('game:start', withPayload(socket, 'game:start', async ({ roomCode, questions, defaultTimeLimit, questionCount, categories }) => {
    if (!isValidRoomCode(roomCode) || (questions != null && !isValidQuestionList(questions)) || !isValidCategories(categories)) {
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
    let resolved = resolveQuestionPool(questions, chosenCategories, timeLimit);
    if (resolved instanceof Promise) {
      resolved = await resolved;
      // La banque a été lue pendant que le salon pouvait changer : revérifier
      if (roomRepository.get(roomCode) !== room || !isHost(room, socket.id)) return;
    }
    if (resolved.error) {
      sendError(socket, ...resolved.error);
      return;
    }

    // Nettoyer les timers précédents
    roomRepository.clearGameTimer(roomCode);

    // Le serveur tire `questionCount` questions au hasard dans le pool
    // startTime conservé tel quel s'il est valide (diffusé aux clients, comme mediaUrl)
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
      durationMs: room.game.durationMs
    };
    
    broadcastRoomState(io, roomCode, room);
    io.to(roomCode).emit('game:start', gameStartedData);
    
    // Pas de timeout de sécurité - on attend vraiment que tous les joueurs soient prêts
  }));

  socket.on('game:restart-with-categories', withPayload(socket, 'game:restart-with-categories', async ({ roomCode, questions, categories, defaultTimeLimit, questionCount }) => {
    if (!isValidRoomCode(roomCode) || (questions != null && !isValidQuestionList(questions)) || !isValidCategories(categories)) {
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
    
    const chosenCategories = normalizeCategoryList(categories);
    const timeLimit = normalizeTimeLimit(defaultTimeLimit, room.defaultTimeLimit);
    let resolved = resolveQuestionPool(questions, chosenCategories, timeLimit);
    if (resolved instanceof Promise) {
      resolved = await resolved;
      if (roomRepository.get(roomCode) !== room || !isHost(room, socket.id)) return;
    }
    if (resolved.error) {
      sendError(socket, ...resolved.error);
      return;
    }

    // Nettoyer les timers précédents
    roomRepository.clearGameTimer(roomCode);

    restartGameWithCategories(room, sanitizeQuestionsFields(sanitizeQuestionsStartTime(resolved.pool)), chosenCategories ?? room.categories, timeLimit, normalizeQuestionCount(questionCount));
    roomRepository.update(roomCode, room);
    
    // Programmer le timer
    scheduleNextQuestionTimer(io, roomCode, room);
    
    const gameStartedData = {
      currentQuestion: toPublicQuestion(room.questions[0]),
      questions: toPublicQuestions(room.questions),
      questionIndex: 0,
      players: toPublicPlayers(room.players),
      defaultTimeLimit: room.defaultTimeLimit,
      durationMs: room.game.durationMs
    };
    
    broadcastRoomState(io, roomCode, room);
    io.to(roomCode).emit('game:start', gameStartedData);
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

    // Nettoyer les timers précédents
    roomRepository.clearGameTimer(roomCode);
    
    // Nouveau tirage dans le pool conservé depuis game:start (voir restartGame)
    restartGame(room);
    roomRepository.update(roomCode, room);
    
    // Programmer le timer
    scheduleNextQuestionTimer(io, roomCode, room);
    
    const gameStartedData = {
      currentQuestion: toPublicQuestion(room.questions[0]),
      questions: toPublicQuestions(room.questions),
      questionIndex: 0,
      players: toPublicPlayers(room.players),
      defaultTimeLimit: room.defaultTimeLimit,
      durationMs: room.game.durationMs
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
    
    if (!room) {
      socket.emit('game:state', { gameState: 'waiting' });
      return;
    }
    
    const gameState = getGameState(room);
    const roomState = getRoomState(room);
    
    // Envoyer l'état complet de la room
    socket.emit('room:state', roomState);
    
    if (gameState.gameState === 'playing') {
      syncPlayerToGame(socket, room);
    } else {
      socket.emit('game:state', { gameState: gameState.gameState });
    }
  }));

  socket.on('game:ready', withPayload(socket, 'game:ready', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    console.log('[game:ready] Événement reçu', { roomCode, socketId: socket.id });
    
    const room = roomRepository.get(roomCode);
    if (!room?.game) {
      console.log('[game:ready] Room ou game non trouvé', { roomCode, hasRoom: !!room, hasGame: !!room?.game });
      return;
    }

    console.log('[game:ready] Joueurs dans la room', { 
      roomCode, 
      players: room.players.map(p => ({ id: p.id, socketId: p.socketId, name: p.name, connected: p.connected })),
      socketId: socket.id
    });

    const player = findPlayerBySocketId(room, socket.id);
    if (!player) {
      console.log('[game:ready] Joueur non trouvé par socketId', { 
        roomCode, 
        socketId: socket.id,
        players: room.players.map(p => ({ id: p.id, socketId: p.socketId, name: p.name }))
      });
      return;
    }

    console.log('[game:ready] Joueur prêt', { roomCode, playerId: player.id, playerName: player.name, socketId: socket.id });

    if (!(room.game.readyPlayers instanceof Set)) {
      room.game.readyPlayers = new Set();
    }
    room.game.readyPlayers.add(player.id);
    
    roomRepository.update(roomCode, room);
    
    if (!maybeStartQuestion(io, roomCode, room)) {
      broadcastRoomState(io, roomCode, room);
    }
  }));

  socket.on('game:answer', withPayload(socket, 'game:answer', ({ roomCode, answer, fields }) => {
    // Réponse principale et/ou champs à deviner (artiste…) : au moins l'un des deux
    const safeAnswer = answer === undefined ? undefined : normalizeAnswerInput(answer);
    const safeFields = fields === undefined ? undefined : normalizeFieldAnswers(fields, LIMITS.ANSWER_MAX);
    if (
      !isValidRoomCode(roomCode)
      || safeAnswer === null
      || safeFields === null
      || (safeAnswer === undefined && safeFields === undefined)
    ) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) return;

    const player = findPlayerBySocketId(room, socket.id);
    if (!player) return;

    // Stocker la réponse sans la valider (validation à la fin du guess)
    const result = storeAnswer(room, socket.id, safeAnswer, safeFields);
    
    if (!result.isValid) return;

    roomRepository.update(roomCode, room);

    // Informer le joueur que sa réponse a été stockée
    socket.emit('game:answer-stored', {
      playerId: player.id
    });
  }));

  socket.on('game:skip-vote', withPayload(socket, 'game:skip-vote', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) {
      return;
    }

    // Vérifier que la partie est toujours en cours
    if (room.gameState !== 'playing') {
      return;
    }


    const player = findPlayerBySocketId(room, socket.id);
    if (!player) {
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

      // Si tous les joueurs ont voté skip
      if (result.allPlayersVoted) {
        // Si on est en phase guess, valider les réponses et passer au reveal
        // On est en phase guess si validatedAnswers n'existe pas ou n'a pas encore été validé
        // (on utilise le flag _validated pour distinguer un objet vide non validé d'un objet vide validé)
        const hasValidatedAnswers = !!room.game?.validatedAnswers;
        const hasValidatedFlag = room.game?.validatedAnswers?._validated === true;
        const isGuessPhase = !hasValidatedAnswers || !hasValidatedFlag;
      
      if (isGuessPhase) {
        
        // Annuler le timer de la phase guess avant de passer au reveal
        roomRepository.clearGameTimer(roomCode);
        
        // Phase guess : valider les réponses
        const validationResult = validateAnswers(room);
        if (validationResult.validated) {
          roomRepository.update(roomCode, room);
          
          
          // Envoyer les réponses des joueurs avec la validation
          const playerAnswers = {};
          for (const [playerId, answer] of Object.entries(room.game.answers)) {
            playerAnswers[playerId] = answer;
          }
          
          io.to(roomCode).emit('game:answers-validated', {
            validatedAnswers: validationResult.validatedAnswers,
            correctPlayers: validationResult.correctPlayers.map(p => p.id),
            players: toPublicPlayers(validationResult.players),
            playerAnswers: playerAnswers, // Envoyer les réponses des joueurs
            validatedFields: validationResult.validatedFields, // Juste/faux par champ (artiste…)
            playerFields: room.game.fieldAnswers || {},
            correctFields: getCorrectFields(room),
            questionIndex: room.game.questionIndex,
            correctAnswer: getCorrectAnswer(room) // Révélée seulement maintenant
          });
        }
        
        // Réinitialiser les votes skip pour la phase reveal
        resetSkipVotes(room);
        roomRepository.update(roomCode, room);
        
        // Passer à la phase reveal
        io.to(roomCode).emit('game:reveal', {
          questionIndex: room.game.questionIndex,
          durationMs: room.game.durationMs,
          correctAnswer: getCorrectAnswer(room),
          correctFields: getCorrectFields(room)
        });
        
        // Programmer directement le timer pour la phase reveal (sans passer par scheduleNextQuestionTimer)
        // car on est déjà en phase reveal
        const revealDurationMs = room.game.durationMs;
        
        const revealTimer = setTimeout(safeTimerCallback('game:skip-vote:reveal', () => {
          const revealRoom = roomRepository.get(roomCode);
          if (!revealRoom || revealRoom.gameState !== 'playing') return;
          
          
          const result = nextQuestion(revealRoom);
          if (!result) return;

          roomRepository.update(roomCode, result.room);
          roomRepository.clearGameTimer(roomCode);

          if (result.isFinished) {
            broadcastRoomState(io, roomCode, result.room);
            io.to(roomCode).emit('game:end', {
              players: toPublicPlayers(result.players)
            });
          } else {
            // Réinitialiser readyPlayers et votes skip pour la nouvelle question
            result.room.game.readyPlayers = new Set();
            result.room.game.goAt = null;
            result.room.game.startedAt = null;
            resetSkipVotes(result.room);
            
            roomRepository.update(roomCode, result.room);
            
            // Envoyer d'abord game:next, puis room:state pour synchroniser tous les clients
            io.to(roomCode).emit('game:next', {
              currentQuestion: toPublicQuestion(result.currentQuestion),
              questions: toPublicQuestions(result.room.questions),
              questionIndex: result.questionIndex,
              durationMs: result.room.game.durationMs
            });
            
            // Ensuite envoyer room:state pour forcer la synchronisation
            broadcastRoomState(io, roomCode, result.room);
          }
        }), revealDurationMs);
        
        roomRepository.setGameTimer(roomCode, revealTimer);
      } else {
        // Phase reveal : passer à la question suivante
        
        // Annuler le timer du reveal AVANT de passer à la question suivante
        roomRepository.clearGameTimer(roomCode);
        
        // Réinitialiser les votes skip avant de passer à la question suivante
        resetSkipVotes(room);
        roomRepository.update(roomCode, room);
        
        // Vérifier que room.gameState est bien 'playing' avant d'appeler nextQuestion
        if (room.gameState !== 'playing') {
          console.error('[game:skip-vote] Room gameState is not playing:', room.gameState);
          return;
        }
        

        const nextResult = nextQuestion(room);
        if (!nextResult) {
          return;
        }

        roomRepository.update(roomCode, nextResult.room);

        if (nextResult.isFinished) {
          broadcastRoomState(io, roomCode, nextResult.room);
          io.to(roomCode).emit('game:end', {
            players: toPublicPlayers(nextResult.players)
          });
        } else {
          // Réinitialiser readyPlayers et votes skip pour la nouvelle question
          nextResult.room.game.readyPlayers = new Set();
          nextResult.room.game.goAt = null;
          nextResult.room.game.startedAt = null;
          resetSkipVotes(nextResult.room);
          
          roomRepository.update(roomCode, nextResult.room);
          
          io.to(roomCode).emit('game:next', {
            currentQuestion: toPublicQuestion(nextResult.currentQuestion),
            questions: toPublicQuestions(nextResult.room.questions),
            questionIndex: nextResult.questionIndex,
            durationMs: nextResult.room.game.durationMs
          });
          
          // Envoyer room:state pour forcer la synchronisation
          broadcastRoomState(io, roomCode, nextResult.room);
        }
      }
    }
  }));

  socket.on('game:next', withPayload(socket, 'game:next', ({ roomCode }) => {
    if (!isValidRoomCode(roomCode)) {
      sendInvalidPayload(socket);
      return;
    }

    const room = roomRepository.get(roomCode);
    if (!room) return;

    if (!isHost(room, socket.id)) {
      sendError(socket, 'UNAUTHORIZED', 'Seul l\'hôte peut passer à la question suivante');
      return;
    }

    // Nettoyer le timer automatique
    roomRepository.clearGameTimer(roomCode);

    const result = nextQuestion(room);
    if (!result) return;

    roomRepository.update(roomCode, result.room);

    if (result.isFinished) {
      broadcastRoomState(io, roomCode, result.room);
      io.to(roomCode).emit('game:end', {
        players: toPublicPlayers(result.players)
      });
    } else {
      // Programmer le timer pour la nouvelle question
      scheduleNextQuestionTimer(io, roomCode, result.room);
      
      broadcastRoomState(io, roomCode, result.room);
      io.to(roomCode).emit('game:next', {
        currentQuestion: toPublicQuestion(result.currentQuestion),
        questionIndex: result.questionIndex,
        startedAt: result.room.game.startedAt,
        durationMs: result.room.game.durationMs
      });
    }
  }));
}

