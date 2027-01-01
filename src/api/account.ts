import { apiRequest } from '@/api/client'
import type { GameRules } from '@/lib/game/rules'
import type { GameDifficulty } from '@/services/eveningService'
import type { PlayerLook } from '@/lib/game/types'

/** Le compte du jeu tel que le serveur le montre (jamais d'id ni de mot de passe) */
export interface GameAccount {
  /** Admin : toutes les pièces, l'éditeur de la banque, la gestion des joueurs */
  admin?: boolean
  /** Éditeur (ou admin) : gère la banque de sons */
  editor?: boolean
  pseudo: string
  avatar: string
  createdAt: string
  level: number
  /** Le chemin parcouru dans le niveau, de 0 à 100 */
  levelPercent?: number
  look: PlayerLook | null
}

/** Les ids choisis pour chaque case de l'avatar ('aucun' = rien) */
export interface LookChoice {
  bg: string
  frame: string
  /** L'effet dessiné autour du chibi sur la scène du Profil */
  effect: string
  title: string
}

export type LookSlot = keyof LookChoice

/** Rareté d'une pièce de paquet (fond, cadre, effet, palette) */
export type Rarity = 'commune' | 'rare' | 'legendaire' | 'mythique'

/**
 * Une pièce du catalogue : à soi ou non. Titre (et anciens personnages) : `hint` dit ce qu'il
 * faut pour l'avoir. Fond et cadre sortent des paquets : `rarity` et `price` en éclats
 * (null pour une pièce de départ).
 */
export interface CatalogItem {
  id: string
  label: string
  emoji?: string | null
  unlocked: boolean
  hint?: string
  rarity?: Rarity | null
  price?: number | null
}

export interface Achievement {
  id: string
  name: string
  description: string
  unlockedAt: string | null
}

/** La progression du compte (Profil) */
export interface AccountProgress {
  level: number
  xp: number
  from: number
  to: number
  stats: {
    games: number
    wins: number
    podiums: number
    found: number
    bestMs: number | null
    /** Extraits trouvés par thème (id du thème) */
    byTheme?: Record<string, number>
  }
  achievements: Achievement[]
  catalog: Record<'base' | LookSlot, CatalogItem[]>
  look: LookChoice & { chibi: ChibiChoice | null }
  /** Les avatars chibi proposés */
  chibi: ChibiCatalogEntry[]
  /** Paquets gagnés (un par niveau, un par succès), ouverts, à ouvrir */
  packs: { earned: number; opened: number; available: number }
  /** Éclats : les doublons, à échanger contre une pièce au choix */
  shards: number
  /** Chances par rareté (%), éclats d'un doublon, prix d'une pièce */
  rules: {
    odds: Record<Rarity, number>
    shards: Record<Rarity, number>
    prices: Record<Rarity, number>
  }
}

/** Une pièce sortie d'un paquet */
export interface PackPiece {
  slot: 'bg' | 'frame' | 'effect' | 'palette'
  /** Une palette : `avatar:palette` */
  id: string
  label: string
  rarity: Rarity
  /** Faux : un doublon, rendu en éclats */
  isNew: boolean
  shards: number
  avatar?: string
  avatarName?: string
  /** Un personnage entier, pas une de ses tenues */
  character?: boolean
}

export interface ChibiChoice {
  avatar: string
  palette: string
  /** Les couleurs posées sur un skin : une autre palette du même avatar */
  chroma?: string
}

export interface ChibiCatalogEntry {
  id: string
  name: string
  palettes: {
    id: string
    name: string
    unlocked: boolean
    rarity: Rarity | null
    price: number | null
  }[]
}

/** Ce qu'une partie a rapporté (`account:progress`, en fin de partie) */
export interface ProgressGain {
  xp: number
  levelBefore: number
  level: number
  achievements: { id: string; name: string; description: string }[]
  /** Paquets gagnés par la partie (un par niveau, un par succès) */
  packs: number
}

export type AccountChange = {
  pseudo?: string
  avatar?: string
  look?: Partial<LookChoice> & {
    /** null : revenir au chibi tiré de l'id du compte */
    chibi?: ChibiChoice | null
  }
}

type AccountReply = { account: GameAccount }

/** Un ami, ou quelqu'un qui demande à l'être (jamais d'identifiant) */
export interface FriendCard {
  pseudo: string
  look: PlayerLook | null
  level: number
}

export interface Friend extends FriendCard {
  /** Faux : demande envoyée, il ne t'a pas encore ajouté */
  mutual: boolean
  /** Le salon où il joue (amis seulement) */
  room: {
    code: string
    phase: 'waiting' | 'playing' | 'finished'
    players: number
    full: boolean
  } | null
  /** Il t'invite dans ce salon */
  invited: boolean
}

export interface FriendsView {
  friends: Friend[]
  requests: FriendCard[]
}

const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })

/** Comptes du jeu : la session est un cookie HttpOnly posé par le serveur */
/** Un salon tout réglé, enregistré sous un nom (mêmes bornes que `server/domain/prefs.js`) */
export interface GameType {
  id: string
  name: string
  categories: string[]
  questionCount: number
  timeLimit: number
  rules?: GameRules
  teams?: number
  hostPlays?: boolean
  difficulty?: GameDifficulty
  isPublic?: boolean
  maxPlayers?: number | null
  lateJoin?: boolean
}

/** Thèmes préférés et types de partie enregistrés */
export interface GamePrefs {
  favoriteThemes: string[]
  gameTypes: GameType[]
}

export const accountApi = {
  me: (): Promise<{ account: GameAccount | null }> => apiRequest('/api/account/me'),
  signup: (pseudo: string, password: string, avatar: string): Promise<AccountReply> =>
    apiRequest('/api/account/signup', post({ pseudo, password, avatar })),
  login: (pseudo: string, password: string): Promise<AccountReply> =>
    apiRequest('/api/account/login', post({ pseudo, password })),
  logout: (): Promise<void> => apiRequest('/api/account/logout', post({})),
  changePassword: (current: string, password: string): Promise<void> =>
    apiRequest('/api/account/password', post({ current, password })),
  remove: (current: string): Promise<void> => apiRequest('/api/account/delete', post({ current })),
  update: (change: AccountChange): Promise<AccountReply> =>
    apiRequest('/api/account/me', { method: 'PATCH', body: JSON.stringify(change) }),
  progress: (): Promise<AccountProgress> => apiRequest('/api/account/progress'),
  openPack: (): Promise<{ pieces: PackPiece[]; progress: AccountProgress }> =>
    apiRequest('/api/account/packs/open', post({})),
  buyPiece: (slot: PackPiece['slot'], id: string): Promise<{ progress: AccountProgress }> =>
    apiRequest('/api/account/pieces/buy', post({ slot, id })),
  friends: (): Promise<FriendsView> => apiRequest('/api/account/friends'),
  addFriend: (pseudo: string): Promise<FriendsView> =>
    apiRequest('/api/account/friends', post({ pseudo })),
  inviteFriend: (pseudo: string): Promise<void> =>
    apiRequest(`/api/account/friends/${encodeURIComponent(pseudo)}/invite`, { method: 'POST' }),
  removeFriend: (pseudo: string): Promise<FriendsView> =>
    apiRequest(`/api/account/friends/${encodeURIComponent(pseudo)}`, { method: 'DELETE' }),
  prefs: (): Promise<GamePrefs> => apiRequest('/api/account/prefs'),
  savePrefs: (prefs: GamePrefs): Promise<GamePrefs> =>
    apiRequest('/api/account/prefs', { method: 'PUT', body: JSON.stringify(prefs) }),
}
