import type { Question } from '@/types'

/** Toujours 'online' : le solo a été retiré (F-06) */
export type GameMode = 'online'

export interface Player {
  id: string // playerId (UUID persistant)
  name: string
  avatar?: string // emoji choisi (défaut serveur : 🎮)
  score: number
  isHost?: boolean
  socketId?: string // socket.id (peut changer à chaque reconnexion)
  connected?: boolean // état de connexion
  disconnectedAt?: number // timestamp de déconnexion
  soundChecked?: boolean // « Tu entends ? » : son testé dans le salon (A-14)
  isAnimator?: boolean // l'hôte qui anime ne joue pas (DR-10)
  team?: string | null // équipe choisie dans le salon (N-04)
}

export interface GameState {
  currentQuestionIndex: number
  score: number
  selectedCategories: string[]
  questions: Question[]
  isGameActive: boolean
  gameMode?: GameMode
  players?: Player[]
}
