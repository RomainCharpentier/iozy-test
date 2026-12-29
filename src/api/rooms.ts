import { apiRequest } from '@/api/client'
import type { GameRules } from '@/lib/game/rules'
import type { PlayerLook } from '@/lib/game/types'

/** Ce que la page d'invitation montre d'un salon (UX-01) : rien de secret */
export interface RoomPreview {
  code: string
  phase: 'waiting' | 'playing' | 'finished'
  host: { name: string; avatar: string } | null
  players: { name: string; avatar: string; look?: PlayerLook | null; isHost: boolean }[]
  /** En partie : l'extrait en cours et le total */
  questionIndex: number | null
  totalQuestions: number | null
  settings: {
    categories: string[]
    defaultTimeLimit?: number
    questionCount?: number | null
    teams?: number
    rules?: GameRules | null
    /** Salon public et son plafond */
    isPublic?: boolean
    maxPlayers?: number | null
    /** Arrivées en pleine partie acceptées (vrai par défaut) */
    lateJoin?: boolean
  }
  /** Salon public plein : un nouveau joueur n'entre plus */
  full?: boolean
}

/** Un salon public, tel que l'accueil le liste */
export interface PublicRoom {
  code: string
  phase: 'waiting' | 'playing' | 'finished'
  host: { name: string; avatar: string; look: PlayerLook | null } | null
  /** Les trois premiers joueurs présents */
  looks: (PlayerLook | null)[]
  players: number
  maxPlayers: number
  full: boolean
  questionIndex: number | null
  totalQuestions: number | null
  settings: {
    categories: string[]
    mode: 'speed' | 'classic'
    questionCount: number | null
    survival?: boolean
    teams: number
  }
}

/** La carte d'un joueur d'un salon (avec un compte) : ce qu'un autre joueur voit en la touchant */
export interface PlayerCardData {
  name: string
  level: number
  stats: { games: number; wins: number; bestMs: number | null }
  /** Ses deux thèmes forts (id du thème, extraits trouvés) */
  themes: { id: string; found: number }[]
  /** Ses trois derniers succès (noms) */
  achievements: string[]
  /** Le score de vos parties ensemble, vu par qui regarde ; null s'il n'y en a pas */
  versus: { me: number; them: number; games: number } | null
}

export const roomsApi = {
  preview: async (code: string): Promise<RoomPreview> =>
    apiRequest<RoomPreview>(`/api/rooms/${encodeURIComponent(code)}`),
  listPublic: async (): Promise<{ rooms: PublicRoom[] }> => apiRequest('/api/rooms/public'),
  playerCard: async (code: string, playerId: string): Promise<PlayerCardData> =>
    apiRequest<PlayerCardData>(
      `/api/rooms/${encodeURIComponent(code)}/players/${encodeURIComponent(playerId)}/card`
    ),
}
