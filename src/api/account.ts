import { apiRequest } from '@/api/client'
import type { PlayerLook } from '@/lib/game/types'
import type { CharacterSlot, CharacterSpec } from '@/components/character/parts'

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
  look: PlayerLook | null
}

/** Les ids choisis pour chaque case de l'avatar ('aucun' = rien) */
export interface LookChoice {
  bg: string
  frame: string
  accessory: string
  title: string
}

export type LookSlot = keyof LookChoice

/** Une pièce du catalogue : débloquée ou non, et ce qu'il faut pour l'avoir */
export interface CatalogItem {
  id: string
  label: string
  emoji?: string | null
  unlocked: boolean
  hint?: string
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
  stats: { games: number; wins: number; podiums: number; found: number; bestMs: number | null }
  achievements: Achievement[]
  catalog: Record<'base' | LookSlot, CatalogItem[]>
  /** Les pièces du personnage 2D, case par case */
  character: Record<CharacterSlot, CatalogItem[]>
  look: LookChoice & { character: CharacterSpec | null; chibi: ChibiChoice | null }
  /** Les avatars chibi proposés ; null : pas encore ouverts sur ce serveur */
  chibi: ChibiCatalogEntry[] | null
}

export interface ChibiChoice {
  avatar: string
  palette: string
}

export interface ChibiCatalogEntry {
  id: string
  name: string
  palettes: { id: string; name: string }[]
}

/** Ce qu'une partie a rapporté (`account:progress`, en fin de partie) */
export interface ProgressGain {
  xp: number
  levelBefore: number
  level: number
  achievements: { id: string; name: string; description: string }[]
  unlocked: { slot: 'base' | LookSlot | CharacterSlot; id: string; label: string; emoji?: string }[]
}

export type AccountChange = {
  pseudo?: string
  avatar?: string
  /** Le personnage 2D, pièce par pièce */
  look?: Partial<LookChoice> & {
    character?: Partial<CharacterSpec> | null
    /** null : revenir au personnage 2D */
    chibi?: ChibiChoice | null
  }
}

type AccountReply = { account: GameAccount }

const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })

/** Comptes du jeu : la session est un cookie HttpOnly posé par le serveur */
export const accountApi = {
  me: (): Promise<{ account: GameAccount | null }> => apiRequest('/api/account/me'),
  signup: (pseudo: string, password: string, avatar: string): Promise<AccountReply> =>
    apiRequest('/api/account/signup', post({ pseudo, password, avatar })),
  login: (pseudo: string, password: string): Promise<AccountReply> =>
    apiRequest('/api/account/login', post({ pseudo, password })),
  logout: (): Promise<void> => apiRequest('/api/account/logout', post({})),
  update: (change: AccountChange): Promise<AccountReply> =>
    apiRequest('/api/account/me', { method: 'PATCH', body: JSON.stringify(change) }),
  progress: (): Promise<AccountProgress> => apiRequest('/api/account/progress'),
  /** Le catalogue du personnage sans compte : les pièces libres, le reste à débloquer */
}
