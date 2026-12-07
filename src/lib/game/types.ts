import type { CharacterSpec } from '@/components/character/parts'
import type { Question } from '@/types'

/** Toujours 'online' : le solo a été retiré (F-06) */
export type GameMode = 'online'

/** Ce que le compte d'un joueur a débloqué et porte (null : rien, ou pas de compte) */
export interface PlayerLook {
  bg: string // id du fond (aucun, rose, violet, cyan, ambre, vert, aurore)
  frame: string // id du cadre (aucun, neon, pointille, double, or, arc-en-ciel)
  accessory: string | null // emoji posé sur l'avatar
  title: string | null // titre affiché sous le nom
  /** Le personnage 2D (ids des pièces) ; absent ou null = l'emoji du joueur */
  character?: CharacterSpec | null
  /** L'avatar chibi : présent, il remplace le personnage 2D partout où le joueur s'affiche */
  chibi?: { avatar: string; palette: string } | null
}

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
  streak?: number // extraits trouvés d'affilée (3 et plus : « en feu »)
  look?: PlayerLook | null // avatar composé du compte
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
