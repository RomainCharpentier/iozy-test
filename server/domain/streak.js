/**
 * Séries : extraits trouvés d'affilée par un joueur. À STREAK_FIRE, il est « en feu » :
 * à la rapidité, chaque extrait trouvé tant que la série dure rapporte STREAK_BONUS de
 * plus. Un extrait manqué éteint la série. L'animateur n'en a pas (il ne joue pas).
 */

export const STREAK_FIRE = 3;
export const STREAK_BONUS = 15;

export function isOnFire(streak) {
  return Number.isInteger(streak) && streak >= STREAK_FIRE;
}

/** Nouvelle partie : toutes les séries repartent de zéro */
export function resetStreaks(room) {
  for (const player of room?.players || []) player.streak = 0;
}

/**
 * Après la validation d'un extrait. `foundIds` : qui a trouvé le titre ; `roundPoints`
 * (rapidité) reçoit le bonus, déjà ajouté au score. Rend ce que la salle annonce.
 */
export function applyStreaks(room, foundIds, roundPoints = null) {
  const found = new Set(foundIds);
  const streaks = {};
  const streakBonus = {};
  const streakEnded = [];
  for (const player of room.players || []) {
    if (player.isAnimator) continue;
    const before = Number.isInteger(player.streak) ? player.streak : 0;
    if (found.has(player.id)) {
      player.streak = before + 1;
      if (roundPoints && isOnFire(player.streak)) {
        player.score += STREAK_BONUS;
        roundPoints[player.id] = (roundPoints[player.id] ?? 0) + STREAK_BONUS;
        streakBonus[player.id] = STREAK_BONUS;
      }
    } else {
      player.streak = 0;
      if (isOnFire(before)) streakEnded.push({ playerId: player.id, length: before });
    }
    streaks[player.id] = player.streak;
  }
  return { streaks, streakBonus, streakEnded };
}
