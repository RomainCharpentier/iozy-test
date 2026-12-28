/**
 * Domaine métier pur - « Survie » (`rules.survival`) : trois vies, un extrait manqué en coûte
 * une, la partie s'arrête au dernier debout. Un éliminé joue encore, sans marquer.
 *
 * Un point par extrait trouvé tant qu'on est debout, quelle que soit la règle ou la manche :
 * tomber plus tard veut dire avoir trouvé plus, donc le score classe tout le monde (podium,
 * soirée, progression) sans calcul à part.
 */

export const LIVES = 3;
/** Extraits tirés d'avance : la partie s'arrête d'elle-même avant */
export const SURVIVAL_QUESTIONS = 40;

/** Chacun pour soi seulement : une équipe n'a pas de vies */
export function isSurvival(room) {
  return room?.rules?.survival === true && !(room.teams > 0);
}

export const isOut = player => player.lives === 0;

const survivors = room => room.players.filter(p => p.isAnimator !== true && p.lives > 0);

/** Nouvelle partie : trois vies à chacun, ou aucune hors « Survie » */
export function resetLives(room) {
  for (const player of room.players) {
    player.lives = isSurvival(room) && player.isAnimator !== true ? LIVES : null;
    player.lostAt = null;
    player.outAt = null;
    player.livesFrom = 0;
  }
  room.survivalSeen = {};
}

/** Extraits déjà jugés */
const judged = room => room.game.questionIndex + (room.game.validatedAnswers?._validated ? 1 : 0);

/** Arrivé en pleine partie : au niveau du plus mal en point, jamais mieux que ceux qui y étaient */
export function joinSurvival(room, player) {
  if (!isSurvival(room) || room.gameState !== 'playing') return;
  // Parti puis revenu : il reprend ses vies, moins une par extrait manqué entre-temps
  const seen = room.survivalSeen?.[player.id];
  if (seen) {
    const { judged: before, ...kept } = seen;
    const lost = Math.min(kept.lives, judged(room) - before);
    Object.assign(player, kept, { livesFrom: 0, lives: kept.lives - lost });
    if (lost > 0) player.lostAt = before + lost;
    if (lost > 0 && isOut(player)) player.outAt = player.lostAt;
    return;
  }
  const [weakest] = survivors(room).sort((a, b) => a.lives - b.lives || a.score - b.score);
  player.lives = weakest?.lives ?? LIVES;
  player.score = weakest?.score ?? 0;
  player.lostAt = null;
  player.outAt = null;
  // L'extrait déjà parti ne lui coûte rien
  player.livesFrom = room.game.questionIndex + (room.game.startedAt ? 1 : 0);
}

/** Points d'un extrait en « Survie » */
export function survivalPoints(player, found) {
  return found && player?.lives > 0 ? 1 : 0;
}

/** Après la validation : une vie de moins à qui n'a pas trouvé. `lostAt` : l'extrait de la
 *  dernière vie perdue ; `outAt` : celui de la chute */
export function loseLives(room, foundIds) {
  if (!isSurvival(room)) return;
  for (const player of survivors(room)) {
    if (!foundIds.includes(player.id) && room.game.questionIndex >= (player.livesFrom ?? 0)) {
      player.lives -= 1;
      player.lostAt = room.game.questionIndex + 1;
      if (isOut(player)) player.outAt = player.lostAt;
    }
    const { lives, score, lostAt, outAt } = player;
    room.survivalSeen[player.id] = { lives, score, lostAt, outAt, judged: room.game.questionIndex + 1 };
  }
}

/** Plus qu'un debout, ou plus personne (seul depuis le début, on joue jusqu'à sa dernière vie) */
export function survivalOver(room) {
  if (!isSurvival(room)) return false;
  // Ceux qui sont partis comptent : la partie s'est jouée à plusieurs
  const ids = new Set(Object.keys(room.survivalSeen ?? {}));
  for (const player of room.players) if (player.isAnimator !== true) ids.add(player.id);
  return survivors(room).length <= (ids.size > 1 ? 1 : 0);
}
