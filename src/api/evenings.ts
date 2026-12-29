import { apiRequest } from '@/api/client'
import type { GameRules } from '@/lib/game/rules'
import type { PlayerLook } from '@/lib/game/types'

/** Une soirée dans la liste de l'appareil (N-02) */
export interface EveningSummary {
  id: string
  title: string
  startedAt: string
  updatedAt: string
  games: number
  players: number
  winner: { name: string; avatar: string } | null
  /** Les visages des premiers (null : l'« Invité ») */
  faces: (PlayerLook | null)[]
  /** `rank` : null sans classement (animateur) ; `won` : premier de la soirée, avec des points */
  me: { key: string; name: string; rank: number | null; won: boolean }
}

export interface EveningParticipant {
  key: string
  name: string
  avatar: string
  /** Son visage ce soir-là ; null : l'« Invité » */
  look: PlayerLook | null
}

export interface EveningStanding {
  participant: string
  name: string
  avatar: string
  look: PlayerLook | null
  points: number
  wins: number
  games: number
}

export interface EveningExtract {
  answer: string
  category: string | string[]
  foundBy: string[]
  fastest: { participant: string; ms: number } | null
}

export interface EveningGame {
  endedAt: string
  mode: 'speed' | 'classic'
  /** Ce qui nomme le jeu joué ; absent des soirées d'avant le 2026-12-29 */
  rules?: Partial<GameRules>
  source: { packs: string[] } | { categories: string[] }
  questionCount: number
  ranking: { participant: string; score: number; rank: number }[]
  /** Partie en équipes (N-04) : membres en clés de participant */
  teams?: { id: string; score: number; rank: number; members: string[] }[]
  extracts: EveningExtract[]
}

/** La fiche d'une soirée : ce qui reste après les parties (jamais une réponse fausse, Q-09) */
export interface Evening {
  id: string
  title: string
  startedAt: string
  updatedAt: string
  participants: EveningParticipant[]
  standings: EveningStanding[]
  games: EveningGame[]
}

const json = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })

export const eveningsApi = {
  mine: (deviceSecret: string): Promise<{ evenings: EveningSummary[] }> =>
    apiRequest('/api/evenings/mine', json({ deviceSecret })),
  get: (id: string): Promise<Evening> => apiRequest(`/api/evenings/${encodeURIComponent(id)}`),
  rename: (id: string, title: string, deviceSecret: string): Promise<Evening> =>
    apiRequest(`/api/evenings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title, deviceSecret }),
    }),
  eraseMyName: (deviceSecret: string): Promise<{ erased: number }> =>
    apiRequest('/api/evenings/erase', json({ deviceSecret })),
}
