/**
 * Le compte du jeu (un compte par app) : qui est connecté, inscription, connexion,
 * pseudo et avatar. Les pages passent par ici (ou par `lib/account`), jamais par `api/`.
 */
import { ApiError } from '@/api/client'
import { accountApi } from '@/api/account'
import type { AccountChange, FriendsView, GameAccount, PackPiece, Rarity } from '@/api/account'

export type {
  AccountChange,
  AccountProgress,
  Achievement,
  CatalogItem,
  ChibiCatalogEntry,
  ChibiChoice,
  GameAccount,
  LookChoice,
  LookSlot,
  PackPiece,
  ProgressGain,
  Friend,
  FriendCard,
  FriendsView,
  Rarity,
} from '@/api/account'

export const PSEUDO_MIN = 2
export const PSEUDO_MAX = 20
export const PASSWORD_MIN = 8

/** Ce que dit le serveur : un compte, personne, ou rien (serveur muet : on ne déconnecte pas) */
export type AccountLookup =
  | { status: 'account'; account: GameAccount }
  | { status: 'none' }
  | { status: 'unreachable' }

export async function lookupAccount(): Promise<AccountLookup> {
  try {
    const { account } = await accountApi.me()
    return account ? { status: 'account', account } : { status: 'none' }
  } catch {
    return { status: 'unreachable' }
  }
}

/** Une erreur d'API lisible, et le champ qu'elle concerne s'il y en a un */
export interface AccountError {
  message: string
  field?: 'pseudo' | 'password' | 'current' | 'avatar'
}

export function accountErrorOf(error: unknown): AccountError {
  if (error instanceof ApiError && error.status !== undefined) {
    const field = (error.response as { field?: unknown } | undefined)?.field
    return {
      message: error.message,
      ...(field === 'pseudo' || field === 'password' || field === 'current' || field === 'avatar'
        ? { field }
        : {}),
    }
  }
  return { message: 'Le serveur ne répond pas. Réessaie dans un instant.' }
}

/** Vérification avant envoi (le serveur refait la même) ; null si tout va bien */
export function checkSignup(pseudo: string, password: string): AccountError | null {
  const p = pseudo.trim()
  if (p.length < PSEUDO_MIN || p.length > PSEUDO_MAX) {
    return { message: `Ton pseudo fait ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères.`, field: 'pseudo' }
  }
  if (password.length < PASSWORD_MIN) {
    return {
      message: `Ton mot de passe fait au moins ${PASSWORD_MIN} caractères.`,
      field: 'password',
    }
  }
  return null
}

export async function signup(pseudo: string, password: string, avatar: string) {
  return (await accountApi.signup(pseudo.trim(), password, avatar)).account
}

export async function login(pseudo: string, password: string) {
  return (await accountApi.login(pseudo.trim(), password)).account
}

export function logout(): Promise<void> {
  return accountApi.logout()
}

/** Les autres sessions du compte se ferment, celle-ci reste */
export function changePassword(current: string, password: string): Promise<void> {
  return accountApi.changePassword(current, password)
}

/** Le compte, ses amis et son nom dans les soirées : rien ne revient */
export function deleteAccount(current: string): Promise<void> {
  return accountApi.remove(current)
}

export async function updateAccount(change: AccountChange) {
  return (await accountApi.update(change)).account
}

/** Niveau, succès et catalogue de l'avatar du compte connecté */
/** Porter une pièce sortie d'un paquet : le changement de look à envoyer */
export function lookOfPiece(piece: PackPiece): NonNullable<AccountChange['look']> {
  if (piece.slot !== 'palette') return { [piece.slot]: piece.id }
  const [avatar, palette] = piece.id.split(':')
  return { chibi: { avatar, palette } }
}

export function loadProgress() {
  return accountApi.progress()
}

/** Ouvre un paquet : le serveur tire trois pièces et rend la progression à jour */
export function openPack() {
  return accountApi.openPack()
}

/** Échange des éclats contre une pièce choisie (une palette : `avatar:palette`) */
export async function buyPiece(slot: 'bg' | 'frame' | 'effect' | 'palette', id: string) {
  return (await accountApi.buyPiece(slot, id)).progress
}

export const RARITY_NAMES = {
  commune: 'Commune',
  rare: 'Rare',
  legendaire: 'Légendaire',
  mythique: 'Mythique',
} as const

const RARITY_ORDER = Object.keys(RARITY_NAMES)
/** De la pièce de départ (sans rareté) à la mythique */
export const byRarity = (a: { rarity: Rarity | null }, b: { rarity: Rarity | null }) =>
  RARITY_ORDER.indexOf(a.rarity ?? '') - RARITY_ORDER.indexOf(b.rarity ?? '')

/** Les amis et les demandes reçues ; null si le serveur ne répond pas */
export async function loadFriends(): Promise<FriendsView | null> {
  try {
    return await accountApi.friends()
  } catch {
    return null
  }
}

export const addFriend = (pseudo: string) => accountApi.addFriend(pseudo)
export const inviteFriend = (pseudo: string) => accountApi.inviteFriend(pseudo)
export const removeFriend = (pseudo: string) => accountApi.removeFriend(pseudo)
