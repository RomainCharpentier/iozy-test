/**
 * Domaine métier pur - Ce qu'une partie laisse derrière elle (phase 3).
 *
 * - `recordRound` : à chaque validation, qui a trouvé, en combien de temps (rapidité),
 *   ce que chacun a écrit, les points de la manche et les scores après elle (R-14).
 * - `buildRecap` : le récapitulatif envoyé avec `game:end` (A-04) : un extrait par manche
 *   jouée, avec sa réponse, ses champs et de quoi le réécouter au même départ.
 * - `recordEvening` / `getPublicEvening` : le classement de la soirée (N-07), cumulé sur
 *   les parties d'un même salon, en mémoire seulement.
 */

import { otherAcceptedAnswers } from './answerUtils.js';
import { cleanFields } from './questionFields.js';

/** Enregistre une manche validée dans `room.roundHistory` */
export function recordRound(room, { found = [], foundAt = {}, roundPoints = {}, answers = {} }) {
  const game = room.game;
  if (!game) return;
  const scores = {};
  // L'animateur n'est pas classé (DR-10)
  for (const player of room.players) {
    if (player.isAnimator !== true) scores[player.id] = player.score;
  }
  room.roundHistory = room.roundHistory || [];
  // Une manche n'est enregistrée qu'une fois (validation unique, mais on reste prudent)
  room.roundHistory = room.roundHistory.filter(r => r.questionIndex !== game.questionIndex);
  room.roundHistory.push({
    questionIndex: game.questionIndex,
    // Qui jouait vraiment cet extrait : les présents, et qui a trouvé avant de se couper
    seated: Object.keys(scores).filter(id => found.includes(id) || room.players.find(p => p.id === id).connected !== false),
    found: [...found],
    foundAt: { ...foundAt },
    roundPoints: { ...roundPoints },
    answers: { ...answers },
    scores,
  });
}

/** Ce qu'il faut pour réécouter un extrait au départ joué (le client calcule la seconde) */
function mediaOf(question) {
  const media = {
    mediaUrl: question.mediaUrl,
    type: question.type,
  };
  for (const key of ['startTime', 'endTime', 'duration', 'startFraction', 'timeLimit', 'rate']) {
    if (typeof question[key] === 'number') media[key] = question[key];
  }
  return media;
}

/**
 * Récapitulatif de la partie : les manches jouées, dans l'ordre. Rien de secret : chaque
 * réponse a déjà été révélée à la fin de sa manche.
 */
export function buildRecap(room) {
  const rounds = [...(room.roundHistory || [])]
    .sort((a, b) => a.questionIndex - b.questionIndex)
    .map(round => {
      const question = room.questions?.[round.questionIndex];
      if (!question) return null;
      const fields = cleanFields(question.fields);
      const aliases = otherAcceptedAnswers(question);
      return {
        index: round.questionIndex,
        questionId: question.id ?? question.mediaUrl ?? null,
        answer: question.answer,
        ...(aliases.length > 0 ? { aliases } : {}),
        ...(Object.keys(fields).length > 0 ? { fields } : {}),
        category: question.category,
        ...mediaOf(question),
        found: round.found,
        foundAt: round.foundAt,
        roundPoints: round.roundPoints,
        answers: round.answers,
        scores: round.scores,
      };
    })
    .filter(Boolean);
  return {
    mode: room.rules?.mode ?? 'classic',
    totalQuestions: room.questions?.length ?? 0,
    rounds,
  };
}

/**
 * Ajoute la partie terminée au classement de la soirée : points cumulés, parties jouées,
 * victoires (toutes les premières places à égalité comptent, pas un score nul).
 */
export function recordEvening(room) {
  const evening = room.evening || { games: 0, players: {} };
  evening.games += 1;
  // L'animateur n'est pas classé (DR-10)
  const classed = room.players.filter(p => p.isAnimator !== true);
  const best = Math.max(0, ...classed.map(p => p.score || 0));
  for (const player of classed) {
    const entry = evening.players[player.id] || { id: player.id, points: 0, wins: 0, games: 0 };
    entry.name = player.name;
    entry.avatar = player.avatar;
    entry.points += player.score || 0;
    entry.games += 1;
    if (best > 0 && player.score === best) entry.wins += 1;
    evening.players[player.id] = entry;
  }
  room.evening = evening;
  return evening;
}

/** Vue diffusable de la soirée : les joueurs triés par points, null avant la 1re partie */
export function getPublicEvening(room) {
  if (!room.evening || room.evening.games === 0) return null;
  const connected = new Set(room.players.filter(p => p.connected).map(p => p.id));
  const players = Object.values(room.evening.players)
    .map(entry => ({ ...entry, present: connected.has(entry.id) }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name, 'fr'));
  // Soirée enregistrée (phase 7) : son id sert de lien dès la première fin de partie
  return { ...(room.eveningId ? { id: room.eveningId } : {}), games: room.evening.games, players };
}
