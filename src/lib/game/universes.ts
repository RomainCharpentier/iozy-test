/** Les univers : les thèmes regroupés comme un joueur les pense (accueil, salon) */
import { Castle, Clapperboard, Gamepad2, Music, Sparkles, type LucideIcon } from 'lucide-react'
import type { Category, CategoryInfo } from '@/types'
import { themeNameOf } from '@/lib/game/subThemes'
import { themeLookOf } from '@/lib/game/themeLook'

export interface Universe {
  id: string
  name: string
  Icon: LucideIcon
  /** Son ton de la charte */
  tone: string
  categories: Category[]
}

export const UNIVERSES: Universe[] = [
  {
    id: 'animes',
    name: 'Animes',
    Icon: Sparkles,
    tone: 'var(--tone-pink)',
    categories: ['animes-openings', 'animes-endings', 'animes'],
  },
  {
    id: 'musique',
    name: 'Musique',
    Icon: Music,
    tone: 'var(--tone-violet)',
    categories: ['chansons', 'youtubeurs'],
  },
  {
    id: 'disney',
    name: 'Disney et dessins animés',
    Icon: Castle,
    tone: 'var(--tone-amber)',
    categories: ['disney', 'dessins-animes', 'films-animes'],
  },
  {
    id: 'ecrans',
    name: 'Films et séries',
    Icon: Clapperboard,
    tone: 'var(--tone-green)',
    categories: ['films', 'series'],
  },
  {
    id: 'jeux',
    name: 'Jeux vidéo',
    Icon: Gamepad2,
    tone: 'var(--tone-cyan)',
    categories: ['jeux'],
  },
]

/** L'univers d'un thème : celui choisi dans l'éditeur, sinon celui d'origine ; '' : à part */
export const groupOf = (id: Category, infos: CategoryInfo[]): string =>
  infos.find((c) => c.id === id)?.group ??
  UNIVERSES.find((u) => u.categories.includes(id))?.id ??
  ''

/** Les univers de ces thèmes, réduits à eux ; un thème à part est son propre univers */
export function universesOf(available: Category[], infos: CategoryInfo[]): Universe[] {
  const known = UNIVERSES.map((u) => {
    const inside = available.filter((id) => groupOf(id, infos) === u.id)
    // Ceux d'origine dans leur ordre, puis les autres
    const first = u.categories.filter((id) => inside.includes(id))
    return { ...u, categories: [...first, ...inside.filter((id) => !first.includes(id))] }
  }).filter((u) => u.categories.length > 0)
  const others = available
    .filter((id) => !UNIVERSES.some((u) => u.id === groupOf(id, infos)))
    .map((id) => {
      const { Icon, tone } = themeLookOf(id)
      // Un thème peut porter l'identifiant d'un univers (« jeux »)
      return { id: `theme-${id}`, name: themeNameOf(id, infos), Icon, tone, categories: [id] }
    })
  return [...known, ...others]
}

/** Des thèmes en peu de mots : « Tous les thèmes », leur univers, leurs noms, sinon leur nombre */
export function describeThemes(ids: Category[], all: Category[], infos: CategoryInfo[]): string {
  if (all.length > 1 && all.every((id) => ids.includes(id))) return 'Tous les thèmes'
  const universe = universesOf(all, infos).find(
    (u) => u.categories.length === ids.length && u.categories.every((id) => ids.includes(id))
  )
  if (universe && ids.length > 1) return universe.name
  if (ids.length > 2) return `${ids.length} thèmes`
  return ids.map((id) => themeNameOf(id, infos)).join(', ')
}
