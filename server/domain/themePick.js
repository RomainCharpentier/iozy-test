/**
 * Domaine métier pur - « Le dernier choisit » (`rules.lastPicks`) : tous les trois extraits,
 * le dernier du classement choisit le thème du suivant parmi trois. Sans réponse, le hasard.
 */

import { themesOf } from './bank.js';
import { normalizeAnswer } from './answerUtils.js';
import { drawQuestions, shuffle } from './questionDraw.js';
import { drawPriority, prepareQuestions } from './game.js';
import { playingPlayers } from './room.js';
import { variantsFor, withVariant } from './round.js';
import { survivalOver } from './survival.js';

export const PICK_EVERY = 3;
export const PICK_THEMES = 3;
/** Temps pour choisir ; réglable par IOZYTEST_PICK_MS */
export const PICK_MS = Number(process.env.IOZYTEST_PICK_MS) || 8000;

/** Les extraits d'un thème que la partie n'a pas tirés, ni une autre version de leur réponse */
function unusedIn(room, theme) {
  const answers = new Set(room.questions.map(q => normalizeAnswer(q.answer)));
  return (room.questionPool ?? []).filter(q => themesOf(q).includes(theme) && !answers.has(normalizeAnswer(q.answer)));
}

/** À défaut, le rang d'un extrait du thème tiré pour plus tard (-1 : aucun) */
const laterIn = (room, theme) =>
  room.questions.findIndex((q, i) => i > room.currentQuestionIndex && themesOf(q).includes(theme));

/** Ouvre le choix avant l'extrait suivant (`room.game.themePick`), ou rend null si ce n'est pas le moment */
export function startThemePick(room, random = Math.random) {
  const next = room.currentQuestionIndex + 1;
  if (!room.rules?.lastPicks || next % PICK_EVERY !== 0 || next >= room.questions.length) return null;
  if (survivalOver(room) || !room.game?.validatedAnswers?._validated) return null;
  const players = playingPlayers(room.players).filter(p => p.connected !== false);
  if (players.length < 2) return null;
  const checked = room.categories?.length
    ? room.categories
    : [...new Set((room.questionPool ?? []).flatMap(q => [q.category].flat()))];
  const themes = shuffle(checked, random).filter(theme => unusedIn(room, theme).length > 0 || laterIn(room, theme) !== -1).slice(0, PICK_THEMES);
  if (themes.length < 2) return null;
  // Ex æquo en bas : l'un d'eux, au hasard. « Survie » : parmi ceux encore debout
  const [last] = shuffle(players.filter(p => p.lives !== 0), random).sort((a, b) => a.score - b.score);
  // Ceux encore debout sont tous absents
  if (!last) return null;
  room.game.themePick = { playerId: last.id, themes, durationMs: PICK_MS };
  return room.game.themePick;
}

/** Remplace l'extrait suivant par un extrait du thème (absent : l'un des trois, au hasard) */
export function applyThemePick(room, theme = null, random = Math.random) {
  const pick = room.game?.themePick;
  if (!pick || pick.done) return false;
  if (theme !== null && !pick.themes.includes(theme)) return false;
  const chosen = theme ?? shuffle(pick.themes, random)[0];
  const [question] = drawQuestions(unusedIn(room, chosen), 1, {
    avoid: room.playedGames ?? [], random, priority: drawPriority(room),
  });
  const next = room.currentQuestionIndex + 1;
  if (question) {
    const [prepared] = prepareQuestions(room, [question]);
    // La manche spéciale prévue à cette place reste, si l'extrait s'y prête
    const [variant] = variantsFor(prepared, [room.questions[next].variant].filter(Boolean));
    room.questions[next] = variant ? withVariant(prepared, variant, random) : prepared;
  } else {
    const later = laterIn(room, chosen);
    [room.questions[next], room.questions[later]] = [room.questions[later], room.questions[next]];
  }
  pick.done = true;
  return true;
}
