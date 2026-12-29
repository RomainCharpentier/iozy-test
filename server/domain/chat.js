/**
 * Petit chat du salon et de la partie : un message court, que la bulle du personnage
 * montre chez tout le monde. Ouvert dès le salon et après la partie ; fermé pendant
 * qu'on devine (sinon on souffle la réponse).
 */

export const CHAT_MAX_LENGTH = 80;
export const CHAT_COOLDOWN_MS = 1200;

/**
 * Le message nettoyé (caractères de contrôle retirés, espaces resserrés, 80 caractères
 * au plus), ou null s'il n'y a rien à dire.
 */
export function normalizeChatMessage(text) {
  if (typeof text !== 'string') return null;
  const clean = text.replace(/\p{C}+/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return Array.from(clean).slice(0, CHAT_MAX_LENGTH).join('');
}

/** Un extrait se devine en ce moment : le chat est fermé */
export function isGuessing(room) {
  const game = room?.game;
  return Boolean(game?.startedAt) && !game.validatedAnswers?._validated;
}

/**
 * Le joueur peut-il écrire maintenant ? Pose l'instant de son message s'il le peut.
 */
export function tryChat(room, player, now = Date.now()) {
  if (!room || !player || (room.gameState === 'playing' && isGuessing(room))) return false;
  // Chat coupé par un admin pour ce compte (roomHandlers.js, `applyAccount`)
  if (player.chatOff) return false;
  if (typeof player.lastChatAt === 'number' && now - player.lastChatAt < CHAT_COOLDOWN_MS) {
    return false;
  }
  player.lastChatAt = now;
  return true;
}
