/**
 * Petit chat de partie et séries (« en feu ») : les mêmes valeurs que le serveur
 * (`server/domain/chat.js`, `server/domain/streak.js`).
 */

export const CHAT_MAX_LENGTH = 80
export const CHAT_COOLDOWN_MS = 1200
/** Le temps que le message reste en bulle au-dessus du personnage */
export const CHAT_BUBBLE_MS = 4000
/** Messages gardés dans le fil */
export const CHAT_LOG_MAX = 40

/** Extraits trouvés d'affilée pour être « en feu » */
export const STREAK_FIRE = 3

export function isOnFire(streak: number | undefined): boolean {
  return typeof streak === 'number' && streak >= STREAK_FIRE
}

export interface StreakNewsInput {
  streaks?: Record<string, number>
  streakBonus?: Record<string, number>
  streakEnded?: { playerId: string; length: number }[]
}

/**
 * L'annonce d'un extrait validé : qui vient de prendre feu, qui l'est encore, qui s'éteint.
 * `nameOf` donne « Toi » pour le joueur local. Rien à dire : null.
 */
export function streakNews(
  { streaks = {}, streakBonus = {}, streakEnded = [] }: StreakNewsInput,
  nameOf: (playerId: string) => string
): string | null {
  const parts: string[] = []
  const lit = Object.entries(streaks).filter(([, n]) => n === STREAK_FIRE)
  for (const [id] of lit) {
    const bonus = streakBonus[id]
    parts.push(`${nameOf(id)} : 3 d’affilée, en feu${bonus ? ` (+${bonus})` : ''} !`)
  }
  const burning = Object.entries(streaks).filter(([, n]) => n > STREAK_FIRE)
  for (const [id, n] of burning) {
    const bonus = streakBonus[id]
    parts.push(`${nameOf(id)} : ${n} d’affilée${bonus ? ` (+${bonus})` : ''}`)
  }
  for (const { playerId, length } of streakEnded) {
    parts.push(`${nameOf(playerId)} s’éteint après ${length} d’affilée`)
  }
  return parts.length > 0 ? parts.join(' · ') : null
}
