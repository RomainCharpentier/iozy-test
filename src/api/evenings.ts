import { apiRequest } from '@/api/client'

/** Une soirée dans la liste de l'appareil (N-02) */
export interface EveningSummary {
  id: string
  title: string
  startedAt: string
  updatedAt: string
  games: number
  players: number
  winner: { name: string; avatar: string } | null
  me: { name: string }
}

export interface EveningParticipant {
  key: string
  name: string
  avatar: string
}

export interface EveningStanding {
  participant: string
  name: string
  avatar: string
  points: number
  wins: number
  games: number
}

export interface EveningExtract {
  answer: string
  category: string
  foundBy: string[]
  fastest: { participant: string; ms: number } | null
}

export interface EveningGame {
  endedAt: string
  mode: 'speed' | 'classic'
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

/** Difficulté calculée d'un extrait (D-02), pour l'éditeur */
export interface ExtractDifficulty {
  plays: number
  rate: number
  avgMs: number | null
  label: 'facile' | 'moyen' | 'expert' | null
  flags: ('trop-facile' | 'introuvable')[]
}

export const difficultyApi = {
  all: (): Promise<Record<string, ExtractDifficulty>> => apiRequest('/api/bank/difficulty'),
}
