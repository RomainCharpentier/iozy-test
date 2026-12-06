/**
 * Réactions en direct : un joueur envoie une phrase toute faite, que son personnage
 * joue chez tout le monde. Une liste fermée (jamais de texte libre : pas de réponse
 * soufflée ni de message à modérer) et un temps minimal entre deux réactions.
 */

export const REACTION_IDS = ['facile', 'savais', 'quoi', 'presque', 'bravo', 'rire'];
export const REACTION_COOLDOWN_MS = 1200;

export function isValidReaction(id) {
  return typeof id === 'string' && REACTION_IDS.includes(id);
}

/**
 * Le joueur peut-il réagir maintenant ? Pose l'instant de sa réaction s'il le peut.
 * Seulement pendant une partie, et pas en pause.
 */
export function tryReact(room, player, now = Date.now()) {
  if (!room || !player || room.gameState !== 'playing' || room.pause) return false;
  if (typeof player.lastReactionAt === 'number' && now - player.lastReactionAt < REACTION_COOLDOWN_MS) {
    return false;
  }
  player.lastReactionAt = now;
  return true;
}
