/**
 * Service de jeu - Logique métier pour le jeu
 */
export const TIMING = {
  REVEAL_DELAY: 5000,
  COUNTDOWN_WARNING_THRESHOLD: 3,
  // Durée d'une question (secondes) : bornes alignées sur le serveur (server/handlers/validation.js)
  DEFAULT_TIME_LIMIT: 20,
  MIN_TIME_LIMIT: 10,
  MAX_TIME_LIMIT: 60,
  TIME_LIMIT_STEP: 5,
  CONNECTION_TIMEOUT: 10000,
  ROOM_JOIN_DELAY: 1000,
} as const

export const QUESTION_COUNT = {
  DEFAULT: 20,
  MIN: 1,
  MAX: 50,
  // Taille max du pool envoyé au serveur (LIMITS.QUESTIONS_MAX côté serveur)
  POOL_MAX: 500,
} as const

/**
 * Service de jeu - API publique
 */
export class GameService {
  /**
   * Valide et normalise un timeLimit
   * Retourne une valeur entre MIN_TIME_LIMIT et MAX_TIME_LIMIT
   */
  static validateTimeLimit(timeLimit?: number | null): number {
    if (!timeLimit || !Number.isFinite(timeLimit) || timeLimit <= 0) {
      return TIMING.DEFAULT_TIME_LIMIT
    }
    if (timeLimit < TIMING.MIN_TIME_LIMIT) {
      return TIMING.MIN_TIME_LIMIT
    }
    if (timeLimit > TIMING.MAX_TIME_LIMIT) {
      return TIMING.MAX_TIME_LIMIT
    }
    return timeLimit
  }
}
