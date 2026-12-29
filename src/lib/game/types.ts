import type { Question } from '@/types'

/** Toujours 'online' : le solo a été retiré (F-06) */
export type GameMode = 'online'

/** Ce que le compte d'un joueur a débloqué et porte (null : rien, ou pas de compte) */
export interface PlayerLook {
  bg: string // id du fond (aucun, rose, violet, cyan, ambre, vert, aurore)
  frame: string // id du cadre (aucun, neon, pointille, double, or, arc-en-ciel)
  title: string | null // titre affiché sous le nom
  /** L'avatar chibi du compte ; absent ou null = l'« Invité » (`lib/avatar/player`) */
  chibi?: { avatar: string; palette: string; chroma?: string } | null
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
  lives?: number | null // « Survie » : vies restantes (null hors survie)
  lostAt?: number | null // « Survie » : numéro de l'extrait de sa dernière vie perdue
  outAt?: number | null // « Survie » : numéro de l'extrait qui l'a éliminé
  streak?: number // extraits trouvés d'affilée (3 et plus : « en feu »)
  look?: PlayerLook | null // avatar composé du compte
  level?: number | null // niveau du compte (mini-carte du classement), null sans compte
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
