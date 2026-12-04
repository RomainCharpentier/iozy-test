/**
 * Les soirées (N-02) : ce que l'appareil a joué, la fiche d'une soirée, et
 * « Effacer mon nom » (Q-09). Les pages passent par ici, jamais par `api/`.
 */
import { ApiError } from '@/api/client'
import { difficultyApi, eveningsApi } from '@/api/evenings'
import type { Evening, EveningGame, EveningSummary, ExtractDifficulty } from '@/api/evenings'
import { getDeviceSecret } from '@/utils/deviceSecret'

export type { Evening, EveningGame, EveningSummary, ExtractDifficulty }

/** Le nom que garde une soirée après « Effacer mon nom » */
export const ERASED_NAME = 'Joueur invité'

export async function loadMyEvenings(): Promise<EveningSummary[]> {
  const { evenings } = await eveningsApi.mine(getDeviceSecret())
  return evenings
}

/** La fiche, ou null si elle n'existe plus (plus d'un an, lien faux) */
export async function loadEvening(id: string): Promise<Evening | null> {
  try {
    return await eveningsApi.get(id)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export function renameEvening(id: string, title: string): Promise<Evening> {
  return eveningsApi.rename(id, title.trim(), getDeviceSecret())
}

/** Retire le nom de cet appareil (et du compte) de toutes ses soirées ; rend le nombre de soirées */
export async function eraseMyName(): Promise<number> {
  const { erased } = await eveningsApi.eraseMyName(getDeviceSecret())
  return erased
}

export function checkEveningTitle(title: string): string | null {
  const t = title.trim()
  if (!t) return 'Donne un nom à la soirée.'
  if (t.length > 60) return '60 caractères au plus.'
  return null
}

const DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const SHORT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function formatEveningDate(iso: string, style: 'long' | 'short' = 'short'): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return (style === 'long' ? DATE : SHORT).format(date)
}

export function formatTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : TIME.format(date)
}

/** « 3 parties · 5 joueurs » */
export function describeEveningSize(games: number, players: number): string {
  return `${games} partie${games > 1 ? 's' : ''} · ${players} joueur${players > 1 ? 's' : ''}`
}

/** Ce qui a été joué : les packs, ou les thèmes (noms lisibles fournis par l'appelant) */
export function describeSource(
  source: EveningGame['source'],
  themeName: (id: string) => string = (id) => id
): string {
  if ('packs' in source) return source.packs.length ? source.packs.join(' · ') : 'Des packs'
  if (source.categories.length === 0) return 'Toute la banque'
  const names = source.categories.map(themeName)
  return names.length > 3
    ? `${names.slice(0, 3).join(' · ')} · +${names.length - 3}`
    : names.join(' · ')
}

/** Le taux de réussite d'un extrait dans une partie : « 3 sur 5 » */
export function foundShare(foundBy: string[], players: number): string {
  return `${foundBy.length} sur ${players}`
}

/** Les extraits que personne n'a trouvés, puis ceux trouvés par tous : les moments d'une partie */
export function extractHighlights(game: EveningGame) {
  const players = game.ranking.length
  return {
    nobody: game.extracts.filter((e) => e.foundBy.length === 0),
    everybody: players > 0 ? game.extracts.filter((e) => e.foundBy.length === players) : [],
  }
}

/** Le plus rapide d'une partie (règle « rapidité ») */
export function fastestOf(
  game: EveningGame
): { participant: string; ms: number; answer: string } | null {
  let best: { participant: string; ms: number; answer: string } | null = null
  for (const extract of game.extracts) {
    if (extract.fastest && (!best || extract.fastest.ms < best.ms)) {
      best = { ...extract.fastest, answer: extract.answer }
    }
  }
  return best
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`
}

// ---- Difficulté des extraits (D-02), pour l'éditeur ----

export async function loadDifficulty(): Promise<Record<string, ExtractDifficulty>> {
  try {
    return await difficultyApi.all()
  } catch {
    // Pas encore de chiffres, ou pas le droit : rien à montrer
    return {}
  }
}

const LABELS: Record<NonNullable<ExtractDifficulty['label']>, string> = {
  facile: 'Facile',
  moyen: 'Moyen',
  expert: 'Expert',
}

/** « Facile · 80 % trouvé », ou null tant qu'il n'y a pas assez de parties */
export function describeDifficulty(d: ExtractDifficulty | undefined): string | null {
  if (!d || d.label === null) return null
  return `${LABELS[d.label]} · ${Math.round(d.rate * 100)} % trouvé`
}

export function describeFlags(d: ExtractDifficulty | undefined): string[] {
  return (d?.flags ?? []).map((f) =>
    f === 'trop-facile'
      ? 'Trop facile : tout le monde en moins de 3 s'
      : 'Introuvable : personne en 5 parties'
  )
}

/** Niveau de la partie, réglé dans le salon (D-02) */
export type GameDifficulty = 'mixed' | 'easy' | 'expert'

export const DIFFICULTY_CHOICES: { id: GameDifficulty; label: string; hint: string }[] = [
  { id: 'mixed', label: 'Mélangé', hint: 'Tous les extraits' },
  { id: 'easy', label: 'Facile', hint: 'D’abord ceux que la plupart trouvent' },
  { id: 'expert', label: 'Expert', hint: 'D’abord ceux que peu trouvent' },
]
