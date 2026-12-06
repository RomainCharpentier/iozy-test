/**
 * Réactions en direct et séries (« en feu ») : les mêmes valeurs que le serveur
 * (`server/domain/reactions.js`, `server/domain/streak.js`).
 */

export type ReactionId = 'facile' | 'savais' | 'quoi' | 'presque' | 'bravo' | 'rire'

export const REACTIONS: { id: ReactionId; label: string }[] = [
  { id: 'facile', label: 'Trop facile !' },
  { id: 'savais', label: 'Je le savais !' },
  { id: 'presque', label: 'Presque !' },
  { id: 'quoi', label: 'Hein ?!' },
  { id: 'bravo', label: 'Bien joué !' },
  { id: 'rire', label: 'Ha ha !' },
]

export const REACTION_COOLDOWN_MS = 1200
/** Le temps que la bulle reste au-dessus du personnage */
export const REACTION_SHOW_MS = 2600

export function reactionLabel(id: string): string | null {
  return REACTIONS.find((r) => r.id === id)?.label ?? null
}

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
