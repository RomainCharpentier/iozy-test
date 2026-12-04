/**
 * Domaine métier pur - Contester une réponse refusée (A-02, phase 3).
 *
 * Après la partie, un joueur qui n'a pas trouvé un extrait peut proposer ce qu'il avait
 * écrit (« Furuba » pour « Fruits Basket »). L'hôte tranche :
 * - acceptée : l'écriture vaut pour le reste de la soirée (alias ajouté aux questions du
 *   salon, jamais à la banque) et part dans « À vérifier » pour l'éditeur (handler) ;
 * - refusée : rien ne change.
 * Les points de la partie ne bougent pas.
 */

import { randomUUID } from 'node:crypto';
import { withAlias } from './questionAliases.js';
import { matchesAnswer } from './answerUtils.js';

export const CONTESTS_MAX = 50;

const questionKey = question => question?.id ?? question?.mediaUrl ?? null;

/**
 * Enregistre une contestation. Le texte est celui que le serveur a gardé pour ce joueur
 * (jamais un texte envoyé après coup). Renvoie `{ contest }` ou `{ error }`.
 */
export function submitContest(room, playerId, questionIndex) {
  if (room.gameState !== 'finished' || !room.lastRecap) return { error: 'NOT_FINISHED' };
  const round = room.lastRecap.rounds.find(r => r.index === questionIndex);
  if (!round) return { error: 'UNKNOWN_QUESTION' };
  if (round.found.includes(playerId)) return { error: 'ALREADY_FOUND' };
  const text = typeof round.answers[playerId] === 'string' ? round.answers[playerId].trim() : '';
  if (!text) return { error: 'NO_ANSWER' };
  room.contests = room.contests || [];
  if (room.contests.some(c => c.playerId === playerId && c.questionIndex === questionIndex)) {
    return { error: 'DUPLICATE' };
  }
  if (room.contests.length >= CONTESTS_MAX) return { error: 'TOO_MANY' };
  const player = room.players.find(p => p.id === playerId);
  const contest = {
    id: randomUUID(),
    questionIndex,
    questionId: round.questionId,
    answer: round.answer,
    text,
    playerId,
    playerName: player?.name ?? '',
    status: 'pending',
  };
  room.contests.push(contest);
  room.updatedAt = Date.now();
  return { contest };
}

/**
 * Les écritures acceptées pendant la soirée, réappliquées à un nouveau pool (« Changer les
 * thèmes » relit la banque, qui ne les a pas).
 */
export function applyEveningAliases(room, questions) {
  const extra = room.eveningAliases || {};
  if (Object.keys(extra).length === 0) return questions;
  return questions.map(q => {
    const texts = extra[questionKey(q)];
    return texts ? texts.reduce((acc, text) => withAlias(acc, text), q) : q;
  });
}

/** Ajoute l'alias aux questions du salon (pool et partie) et au récapitulatif */
function applyAliasInRoom(room, contest) {
  room.eveningAliases = room.eveningAliases || {};
  const texts = room.eveningAliases[contest.questionId] || [];
  room.eveningAliases[contest.questionId] = [...texts, contest.text];
  const sameQuestion = q => questionKey(q) === contest.questionId;
  const update = list => (list || []).map(q => (sameQuestion(q) ? withAlias(q, contest.text) : q));
  room.questions = update(room.questions);
  room.questionPool = update(room.questionPool);
  const round = room.lastRecap?.rounds.find(r => r.index === contest.questionIndex);
  if (round) {
    const question = room.questions.find(sameQuestion);
    if (question?.aliases?.length) round.aliases = [...question.aliases];
  }
}

/**
 * L'hôte tranche une contestation en attente. Renvoie `{ contest }` ou `{ error }`.
 * Une écriture déjà acceptée par la comparaison (alias déjà là) est acceptée sans doublon.
 */
export function resolveContest(room, contestId, accept) {
  const contest = (room.contests || []).find(c => c.id === contestId);
  if (!contest) return { error: 'UNKNOWN_CONTEST' };
  if (contest.status !== 'pending') return { error: 'ALREADY_RESOLVED' };
  contest.status = accept ? 'accepted' : 'rejected';
  if (accept) {
    const question = (room.questions || []).find(q => questionKey(q) === contest.questionId);
    if (!question || !matchesAnswer(contest.text, question)) applyAliasInRoom(room, contest);
  }
  room.updatedAt = Date.now();
  return { contest };
}

/** Vue diffusable : les contestations de la partie (textes déjà révélés au reveal) */
export function getPublicContests(room) {
  return (room.contests || []).map(({ id, questionIndex, answer, text, playerId, playerName, status }) => ({
    id,
    questionIndex,
    answer,
    text,
    playerId,
    playerName,
    status,
  }));
}
