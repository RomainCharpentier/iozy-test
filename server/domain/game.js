/**
 * Domaine métier pur - Logique de jeu
 * Aucune dépendance externe
 */

import { compareAnswers, matchesAnswer, normalizeAnswer, otherAcceptedAnswers } from './answerUtils.js';
import { guessKeys, cleanFields, validateFieldAnswers } from './questionFields.js';
import { dedupeQuestions, drawQuestions } from './questionDraw.js';
import { withStartFractions } from './questionMedia.js';
import { isSpeedRound, totalizeSpeedRound, withVariants, guessDurationMs, classicPoints } from './round.js';
import { buildRecap, recordEvening, recordRound } from './recap.js';
import { refreshAnimators, isAnimator, playingPlayers } from './room.js';
import { questionKey } from './bank.js';
import { rankOf } from './difficulty.js';
import { resetTeamScores, scoreTeamRound, teamStandings } from './teams.js';
import { applyStreaks, resetStreaks } from './streak.js';

// Durée par défaut d'une question (secondes), alignée sur TIME_LIMIT.DEFAULT (handlers/validation.js)
const DEFAULT_TIME_LIMIT = 20;

// Transition minimale entre deux questions (ms) : écran « Question N sur M » côté client,
// pendant lequel l'extrait suivant se charge. Le « go » n'est pas donné avant sa fin.
export const QUESTION_TRANSITION_MS = 3000;

/**
 * Enregistre le pool de questions de la room et tire la sélection de la partie.
 * - `questionCount` absent (null/undefined) : on garde toutes les questions reçues, dans l'ordre
 *   (compatibilité : l'hôte envoie alors une liste déjà tirée).
 * - Sinon : tirage aléatoire de `questionCount` questions dans le pool (dédupliqué).
 * Le pool complet (avec les réponses) reste côté serveur pour les « Rejouer ».
 */
/** Nouvelle partie : l'historique et le récapitulatif repartent de zéro */
function resetGameMemory(room) {
    room.roundHistory = [];
    room.lastRecap = null;
    // Nouvelle partie : plus de pause (F-05), rôle de l'hôte fixé pour la partie (DR-10)
    room.pause = null;
    refreshAnimators(room);
    // Équipes (N-04) : le cumul repart de zéro à chaque partie
    resetTeamScores(room);
    // Séries : chacun repart de zéro
    resetStreaks(room);
}

/**
 * Ordre de tirage selon la difficulté choisie (D-02) : `room.difficultyRanks`, posé par
 * le handler avant le départ ({ clé: 0|1|2 }) ; null = tirage habituel.
 */
function drawPriority(room) {
    const ranks = room.difficultyRanks;
    return ranks ? question => rankOf(ranks, questionKey(question)) : null;
}

// Parties gardées en mémoire par un salon pour éviter les redites (largement assez pour une soirée)
const PLAYED_GAMES_MAX = 30;

/**
 * Tirage d'une nouvelle partie de la soirée : la partie qui vient d'être jouée rejoint
 * `room.playedGames`, et le tirage évite tous les extraits de la soirée tant qu'il en reste
 * de neufs (les plus anciens reviennent d'abord).
 */
function drawForEvening(room, pool, count) {
    const played = room.playedGames ?? (room.playedGames = []);
    if (room.questions?.length) played.push(room.questions);
    if (played.length > PLAYED_GAMES_MAX) played.splice(0, played.length - PLAYED_GAMES_MAX);
    return drawQuestions(pool, count, { avoid: played.slice(0, -1), previous: played.at(-1) ?? [], priority: drawPriority(room) });
}

function setQuestionPool(room, questions, questionCount) {
    const pool = dedupeQuestions(questions);
    room.questionPool = pool;
    resetGameMemory(room);
    const selection = questionCount == null ? pool : drawForEvening(room, pool, questionCount);
    // Nouveau point de départ aléatoire pour chaque question, à chaque partie
    room.questions = withVariants(withStartFractions(selection), room.rules);
    room.questionCount = room.questions.length;
}

/**
 * Démarre une partie dans un salon
 */
export function startGame(room, questions, defaultTimeLimit, questionCount = null) {
    if (!room) return null;

    setQuestionPool(room, questions, questionCount);
    room.currentQuestionIndex = 0;
    room.gameState = 'playing';
    room.defaultTimeLimit = defaultTimeLimit || room.defaultTimeLimit || DEFAULT_TIME_LIMIT;
    room.updatedAt = Date.now();

    // Initialiser l'état de jeu avec la première question
    // TOUJOURS utiliser room.defaultTimeLimit pour garantir une durée cohérente
    const durationMs = room.defaultTimeLimit * 1000;

    room.game = {
        questionIndex: 0,
        startedAt: null, // Sera défini au moment du "go"
        goAt: null, // Timestamp du signal "go"
        durationMs: durationMs,
        answers: {}, // { playerId: answer } - réponses stockées, non validées
        fieldAnswers: {}, // { playerId: { clé: réponse } } - champs à deviner (artiste…)
        readyPlayers: new Set(), // Set des playerIds prêts
        skipVotes: new Set(), // Set des playerIds qui ont voté skip
        validatedAnswers: {} // { playerId: isCorrect } - réponses validées à la fin du guess
    };

    return room;
}

/**
 * Relance une partie avec de nouvelles catégories
 */
export function restartGameWithCategories(room, questions, categories, defaultTimeLimit, questionCount = null) {
    if (!room) return null;

    // Comme « Rejouer » : on évite autant que possible les extraits déjà joués dans la soirée
    setQuestionPool(room, questions, questionCount);
    room.categories = categories;
    room.currentQuestionIndex = 0;
    room.gameState = 'playing';
    room.defaultTimeLimit = defaultTimeLimit || room.defaultTimeLimit || DEFAULT_TIME_LIMIT;
    room.updatedAt = Date.now();

    // Réinitialiser les scores
    room.players.forEach(player => {
        player.score = 0;
    });

    // Réinitialiser l'état de jeu
    // TOUJOURS utiliser room.defaultTimeLimit pour garantir une durée cohérente
    const durationMs = room.defaultTimeLimit * 1000;

    room.game = {
        questionIndex: 0,
        startedAt: null, // Sera défini au moment du "go"
        goAt: null,
        durationMs: durationMs,
        answers: {},
        fieldAnswers: {}, // { playerId: { clé: réponse } } - champs à deviner (artiste…)
        readyPlayers: new Set(),
        skipVotes: new Set(),
        validatedAnswers: {}
    };

    return room;
}

/**
 * Relance une partie dans les mêmes catégories, avec un nouveau tirage :
 * même nombre de questions, en évitant autant que possible celles déjà jouées dans la soirée,
 * et au minimum dans un nouvel ordre.
 */
export function restartGame(room) {
    if (!room) return null;

    resetGameMemory(room);
    if (room.questions && room.questions.length > 0) {
        const pool = room.questionPool && room.questionPool.length > 0 ? room.questionPool : room.questions;
        const count = room.questionCount || room.questions.length;
        room.questions = withVariants(withStartFractions(drawForEvening(room, pool, count)), room.rules);
    }

    room.currentQuestionIndex = 0;
    room.gameState = 'playing';
    room.updatedAt = Date.now();

    // Réinitialiser les scores
    room.players.forEach(player => {
        player.score = 0;
    });

    // Réinitialiser l'état de jeu
    if (room.questions && room.questions.length > 0) {
        // TOUJOURS utiliser room.defaultTimeLimit pour garantir une durée cohérente
        const durationMs = room.defaultTimeLimit * 1000;

        room.game = {
            questionIndex: 0,
            startedAt: null, // Sera défini au moment du "go"
            goAt: null,
            durationMs: durationMs,
            answers: {},
            fieldAnswers: {}, // { playerId: { clé: réponse } } - champs à deviner (artiste…)
            readyPlayers: new Set(),
            skipVotes: new Set(),
            validatedAnswers: {}
        };
    }

    return room;
}

/**
 * Stocke une réponse d'un joueur (sans la valider)
 */
export function storeAnswer(room, socketId, answer, fieldAnswers = null) {
    if (!room || room.gameState !== 'playing') return { isValid: false };

    const player = room.players.find(p => p.socketId === socketId || p.id === socketId);
    if (!player || isAnimator(player)) return { isValid: false };

    const currentQuestion = room.questions[room.currentQuestionIndex];
    if (!currentQuestion) return { isValid: false };

    // Règle « rapidité » : les réponses passent par game:guess, jugées une à une
    if (isSpeedRound(room)) return { isValid: false };

    // Pas de réponse avant le « go » (chrono non parti) ni après la validation (reveal)
    if (!room.game?.startedAt || room.game.validatedAnswers?._validated) return { isValid: false };

    // Enregistrer la réponse sans la valider
    // `answer` absent : seuls des champs (artiste…) sont envoyés, la réponse principale reste
    if (room.game) {
        if (answer !== undefined) {
            room.game.answers[player.id] = answer;
            // Instant de la dernière modification : le palier d'une manche par paliers
            room.game.answeredAt = room.game.answeredAt || {};
            room.game.answeredAt[player.id] = Math.max(0, Date.now() - room.game.startedAt);
        }
        if (fieldAnswers) {
            // Seules les clés à deviner sont retenues, chaque envoi complète les précédents
            const allowed = new Set(guessKeys(currentQuestion));
            const kept = {};
            for (const [key, value] of Object.entries(fieldAnswers)) {
                if (allowed.has(key)) kept[key] = value;
            }
            room.game.fieldAnswers = room.game.fieldAnswers || {};
            room.game.fieldAnswers[player.id] = { ...room.game.fieldAnswers[player.id], ...kept };
        }
    }

    room.updatedAt = Date.now();
    return {
        isValid: true,
        player,
        currentQuestion
    };
}

/**
 * Valide toutes les réponses stockées (appelé à la fin du guess)
 */
export function validateAnswers(room) {
    if (!room || room.gameState !== 'playing' || !room.game) return { validated: false };
    // Déjà validée : ne pas compter les points une seconde fois
    if (room.game.validatedAnswers?._validated) return { validated: false };

    const currentQuestion = room.questions[room.currentQuestionIndex];
    if (!currentQuestion) return { validated: false };

    if (isSpeedRound(room)) {
        const result = totalizeSpeedRound(room);
        result.validatedAnswers._validated = true;
        room.game.validatedAnswers = result.validatedAnswers;
        room.game.validatedFields = result.validatedFields;
        // Séries : le bonus « en feu » entre dans les points de la manche (équipes, récap)
        const streak = applyStreaks(room, result.correctPlayers.map(p => p.id), result.roundPoints);
        recordRound(room, {
            found: result.correctPlayers.map(p => p.id),
            foundAt: result.foundAt,
            roundPoints: result.roundPoints,
            answers: room.game.answers,
        });
        // Équipes (N-04) : chaque équipe marque la meilleure réponse de ses membres
        const teams = scoreTeamRound(room, result.roundPoints);
        room.updatedAt = Date.now();
        return { validated: true, ...result, ...streak, ...(teams || {}), players: room.players };
    }

    const validatedAnswers = {};
    const validatedFields = {};
    const correctPlayers = [];
    const roundPoints = {};
    const fieldAnswers = room.game.fieldAnswers || {};

    // Joueurs ayant répondu, sur la réponse principale ou sur un champ
    const playerIds = new Set([...Object.keys(room.game.answers), ...Object.keys(fieldAnswers)]);
    for (const playerId of playerIds) {
        const answer = room.game.answers[playerId];
        // Utiliser la fonction de normalisation pour gérer les accents et caractères spéciaux
        const isCorrect = answer !== undefined && matchesAnswer(answer, currentQuestion);

        // Log pour déboguer
        if (answer !== undefined && !isCorrect) {
            const normalizedUser = normalizeAnswer(answer);
            const normalizedCorrect = normalizeAnswer(currentQuestion.answer);
            // Calculer la distance pour le debug
            const maxLength = Math.max(normalizedUser.length, normalizedCorrect.length);
            const distance = normalizedUser.length !== normalizedCorrect.length
                ? Math.abs(normalizedUser.length - normalizedCorrect.length)
                : Array.from(normalizedUser).filter((char, i) => char !== normalizedCorrect[i]).length;
            console.log('[validateAnswers] Réponse incorrecte:', {
                playerId,
                userAnswer: answer,
                correctAnswer: currentQuestion.answer,
                normalizedUser,
                normalizedCorrect,
                distance,
                maxLength,
                maxAllowedDistance: maxLength <= 5 ? 1 : Math.max(1, Math.floor(maxLength * 0.1))
            });
        }

        validatedAnswers[playerId] = isCorrect;

        // +1 point par champ juste ; le titre vaut plus dans une manche spéciale
        const fieldResults = validateFieldAnswers(currentQuestion, fieldAnswers[playerId]);
        if (Object.keys(fieldResults).length > 0) validatedFields[playerId] = fieldResults;
        const mainPoints = classicPoints(currentQuestion, room.game.answeredAt?.[playerId], room.game.durationMs);
        const gained = (isCorrect ? mainPoints : 0) + Object.values(fieldResults).filter(Boolean).length;
        roundPoints[playerId] = gained;

        const player = room.players.find(p => p.id === playerId);
        if (player) {
            player.score += gained;
            if (isCorrect) correctPlayers.push(player);
        }
    }

    // Marquer que les réponses ont été validées (même si validatedAnswers est vide)
    validatedAnswers._validated = true;
    room.game.validatedAnswers = validatedAnswers;
    room.game.validatedFields = validatedFields;
    // Séries : comptées aussi en classique, sans bonus de points
    const streak = applyStreaks(room, correctPlayers.map(p => p.id));
    recordRound(room, {
        found: correctPlayers.map(p => p.id),
        roundPoints,
        answers: room.game.answers,
    });
    // Équipes (N-04) : chaque équipe marque la meilleure réponse de ses membres
    const teams = scoreTeamRound(room, roundPoints);
    room.updatedAt = Date.now();

    return {
        validated: true,
        validatedAnswers,
        validatedFields,
        correctPlayers,
        // Manche spéciale : les points de chacun, pour le « +3 » du champ
        ...(currentQuestion.variant ? { roundPoints } : {}),
        ...streak,
        ...(teams || {}),
        players: room.players
    };
}

/**
 * Vérifie une réponse d'un joueur (fonction legacy, maintenant on utilise storeAnswer + validateAnswers)
 * @deprecated Utiliser storeAnswer + validateAnswers à la place
 */
export function checkAnswer(room, socketId, answer) {
    // Pour compatibilité, on stocke et valide immédiatement
    const storeResult = storeAnswer(room, socketId, answer);
    if (!storeResult.isValid) return { isValid: false };

    const currentQuestion = room.questions[room.currentQuestionIndex];
    // Utiliser la fonction de normalisation pour gérer les accents et caractères spéciaux
    const isCorrect = compareAnswers(answer, currentQuestion.answer);

    if (isCorrect) {
        const player = room.players.find(p => p.socketId === socketId || p.id === socketId);
        if (player) {
            player.score += 1;
        }
        room.updatedAt = Date.now();
        return {
            isValid: true,
            isCorrect: true,
            player: storeResult.player,
            currentQuestion
        };
    }

    return {
        isValid: true,
        isCorrect: false,
        player: storeResult.player,
        currentQuestion
    };
}

/**
 * Vote pour skip (tous doivent voter pour que ça skip)
 */
export function voteSkip(room, socketId) {
    if (!room || room.gameState !== 'playing' || !room.game) {
        return { voted: false };
    }
    // Pas de vote avant le « go » : la question n'a pas encore commencé
    if (!room.game.startedAt) {
        return { voted: false };
    }

    const player = room.players.find(p => p.socketId === socketId || p.id === socketId);
    // L'animateur ne vote pas (DR-10) : il passe par game:next
    if (!player || isAnimator(player)) {
        return { voted: false };
    }

    // Vérifier si le joueur a déjà voté
    if (room.game.skipVotes.has(player.id)) {
        return { voted: false, alreadyVoted: true };
    }

    // Ajouter le vote
    room.game.skipVotes.add(player.id);
    room.updatedAt = Date.now();

    // Tous les joueurs connectés ont voté (comme pour game:ready, un joueur déconnecté
    // ne bloque pas le vote ; le client affiche « X/Y » avec Y = joueurs connectés)
    const connectedPlayers = playingPlayers(room.players).filter(p => p.connected !== false);
    const allPlayersVoted = connectedPlayers.length > 0 &&
        connectedPlayers.every(p => room.game.skipVotes.has(p.id));
    // Pendant la devinette, « Passer » demande tout le monde ; à la révélation, « Suivant »
    // part à la majorité des connectés, ou tout de suite si c'est l'hôte (A-05)
    const isReveal = room.game.validatedAnswers?._validated === true;
    const votes = connectedPlayers.filter(p => room.game.skipVotes.has(p.id)).length;
    const decided = isReveal
        ? player.isHost === true || votes * 2 > connectedPlayers.length
        : allPlayersVoted;

    return {
        voted: true,
        allPlayersVoted,
        decided,
        skipVotes: Array.from(room.game.skipVotes)
    };
}

/**
 * Réinitialise les votes skip (appelé au début d'une nouvelle phase/question)
 */
export function resetSkipVotes(room) {
    if (!room || !room.game) return;
    room.game.skipVotes.clear();
    room.updatedAt = Date.now();
}

/**
 * Passe à la question suivante
 */
export function nextQuestion(room) {
    if (!room || room.gameState !== 'playing') return null;

    room.currentQuestionIndex += 1;
    room.updatedAt = Date.now();

    if (room.currentQuestionIndex >= room.questions.length) {
        // Fin de la partie : récapitulatif (A-04) et classement de la soirée (N-07)
        room.gameState = 'finished';
        room.game = null; // Nettoyer l'état de jeu
        room.pause = null;
        room.lastRecap = buildRecap(room);
        recordEvening(room);
        return {
            room,
            isFinished: true,
            // L'animateur n'est pas classé (DR-10)
            players: playingPlayers(room.players).sort((a, b) => b.score - a.score),
            // Classement des équipes qui ont des membres (N-04) ; [] sans équipes
            teams: teamStandings(room)
        };
    }

    // Initialiser l'état de la nouvelle question
    // TOUJOURS utiliser room.defaultTimeLimit pour garantir une durée cohérente
    // (le client devrait avoir appliqué applyDefaultTimeLimit, mais on force quand même)
    const durationMs = guessDurationMs(room.questions[room.currentQuestionIndex], room.defaultTimeLimit);

    room.game = {
        questionIndex: room.currentQuestionIndex,
        startedAt: null, // Sera défini au moment du "go"
        goAt: null, // Timestamp du signal "go"
        // Début du chrono au plus tôt à la fin de la transition entre questions
        transitionUntil: Date.now() + QUESTION_TRANSITION_MS,
        durationMs: durationMs,
        answers: {}, // Réinitialiser pour la nouvelle question
        fieldAnswers: {}, // { playerId: { clé: réponse } } - champs à deviner (artiste…)
        readyPlayers: new Set(), // Réinitialiser pour la nouvelle question
        skipVotes: new Set(), // Réinitialiser pour la nouvelle question
        validatedAnswers: {} // Réinitialiser pour la nouvelle question
    };

    return {
        room,
        isFinished: false,
        currentQuestion: room.questions[room.currentQuestionIndex],
        questionIndex: room.currentQuestionIndex
    };
}

/**
 * Bonne réponse de la question en cours (à n'envoyer qu'au reveal)
 */
export function getCorrectAnswer(room) {
    if (!room || !room.game || !room.questions) return undefined;
    return room.questions[room.game.questionIndex]?.answer;
}

/** Les autres réponses acceptées de la question en cours (noms, sigles), avec la bonne réponse */
export function getAcceptedAnswers(room) {
    return otherAcceptedAnswers(room?.questions?.[room.game?.questionIndex]);
}

/**
 * Champs de la question en cours (artiste, année…), à n'envoyer qu'au reveal.
 * `guess` dit lesquels les joueurs devaient trouver.
 */
export function getCorrectFields(room) {
    if (!room || !room.game || !room.questions) return undefined;
    const question = room.questions[room.game.questionIndex];
    const fields = cleanFields(question?.fields);
    return Object.keys(fields).length > 0 ? fields : undefined;
}

/**
 * Vérifie si la partie est terminée
 */
export function isGameFinished(room) {
    if (!room || room.gameState !== 'playing') return false;
    return room.currentQuestionIndex >= room.questions.length;
}

/**
 * Récupère l'état actuel du jeu
 */
export function getGameState(room) {
    if (!room) return null;

    if (room.gameState === 'playing' && room.questions && room.questions.length > 0) {
        return {
            gameState: 'playing',
            currentQuestion: room.questions[room.currentQuestionIndex],
            questionIndex: room.currentQuestionIndex,
            players: room.players,
            defaultTimeLimit: room.defaultTimeLimit,
            game: room.game // Inclure startedAt et durationMs
        };
    }

    return {
        gameState: room.gameState || 'waiting'
    };
}


