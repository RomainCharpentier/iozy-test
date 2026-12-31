// Le chibi d'un joueur : celui de son compte (choisi, ou tiré de son id par le serveur), sinon
// l'« Invité » gris, le même pour tous les joueurs sans compte (décision du 2026-12-07).
import type { PlayerLook } from '@/lib/game/types'
import type { AvatarLook } from '@/lib/avatar/manifest'

/** Orbit-7 en palette `invite` : hors catalogue, le serveur la refuse dans un look */
export const GUEST_CHIBI: AvatarLook = { avatar: 'orbit-7', palette: 'invite' }

/** Les personnages de départ (`STARTER_AVATARS` du serveur) ; les autres se gagnent */
export const STARTER_CHIBIS = [
  { id: 'pulsar', name: 'Pulsar' },
  { id: 'groove', name: 'Groove' },
  { id: 'orbit-7', name: 'Orbit-7' },
]

/** Le chibi d'un look : celui du compte, sinon l'« Invité » */
export function chibiOf(look?: Pick<PlayerLook, 'chibi'> | null): AvatarLook {
  return look?.chibi ?? GUEST_CHIBI
}

/**
 * Le décor peint d'un fond gagné (`public/decors/<id>.webp`) : derrière le chibi en pied (scène
 * du Profil) et, recadré, derrière sa tête dans les pastilles. « Aucun » n'en a pas.
 */
export function sceneOf(bg?: string | null): string | null {
  return bg && bg !== 'aucun' ? `${import.meta.env.BASE_URL}decors/${bg}.webp` : null
}

/** Le décor d'une scène (accueil, salon, Profil, carte d'un joueur) : sans fond, le studio */
export const DEFAULT_SCENE = 'violet'
export const stageOf = (bg?: string | null): string => sceneOf(bg) ?? sceneOf(DEFAULT_SCENE)!

/** Le même décor en 1 254 px, pour une scène qui couvre l'écran (768 px y serait flou) */
export const wideStageOf = (bg?: string | null): string =>
  `${import.meta.env.BASE_URL}decors/grand/${bg && bg !== 'aucun' ? bg : DEFAULT_SCENE}.webp`
