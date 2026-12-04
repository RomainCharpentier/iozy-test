import { apiRequest } from '@/api/client'
import type { GameRules } from '@/lib/game/rules'

/** Ce que la page d'invitation montre d'un salon (UX-01) : rien de secret */
export interface RoomPreview {
  code: string
  phase: 'waiting' | 'playing' | 'finished'
  host: { name: string; avatar: string } | null
  players: { name: string; avatar: string; isHost: boolean }[]
  /** En partie : l'extrait en cours et le total */
  questionIndex: number | null
  totalQuestions: number | null
  settings: {
    categories: string[]
    defaultTimeLimit?: number
    questionCount?: number | null
    rules?: GameRules | null
    /** Packs choisis par l'hôte (N-01) */
    packs?: { id: string; name: string }[]
  }
}

export const roomsApi = {
  preview: async (code: string): Promise<RoomPreview> =>
    apiRequest<RoomPreview>(`/api/rooms/${encodeURIComponent(code)}`),
}
