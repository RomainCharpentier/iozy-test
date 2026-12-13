/**
 * Les salons vus de dehors (UX-01) : l'aperçu montré par la page d'invitation avant
 * de demander quoi que ce soit, et les adresses d'un salon.
 */
import { ApiError, roomsApi, type RoomPreview } from '@/api'
import type { PlayerCardData, PublicRoom } from '@/api/rooms'

export type { PlayerCardData, PublicRoom, RoomPreview }

/** La carte d'un joueur du salon ; null pour un invité sans compte ou si le serveur ne répond pas */
export async function loadPlayerCard(
  code: string,
  playerId: string
): Promise<PlayerCardData | null> {
  try {
    return await roomsApi.playerCard(code, playerId)
  } catch {
    return null
  }
}

/** Les salons publics ouverts, pour l'accueil ; null si le serveur ne répond pas */
export async function loadPublicRooms(): Promise<PublicRoom[] | null> {
  try {
    return (await roomsApi.listPublic()).rooms
  } catch {
    return null
  }
}

export type PreviewResult =
  | { status: 'ok'; preview: RoomPreview }
  | { status: 'not-found' }
  | { status: 'unreachable' }

/** Code tapé : majuscules, sans espaces ni tirets (le code se tape sans souci de casse) */
export function normalizeRoomCode(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase()
}

/** Un code plausible : 4 à 8 lettres ou chiffres */
export function isPlausibleRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4,8}$/.test(normalizeRoomCode(code))
}

export async function loadRoomPreview(code: string): Promise<PreviewResult> {
  try {
    const preview = await roomsApi.preview(normalizeRoomCode(code))
    return { status: 'ok', preview }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { status: 'not-found' }
    return { status: 'unreachable' }
  }
}

/** L'adresse d'invitation, celle du lien et du QR (sous le préfixe de l'app) */
export function inviteLink(code: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}rejoindre/${code}`
}

/** « Romain, Léa, Hugo et 2 autres » : trois noms au plus (UX-01) */
export function describePlayers(names: string[], max = 3): string {
  if (names.length === 0) return ''
  if (names.length <= max) {
    return names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`
  }
  const rest = names.length - max
  return `${names.slice(0, max).join(', ')} et ${rest} autre${rest > 1 ? 's' : ''}`
}
