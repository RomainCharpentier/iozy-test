import type { Category } from '@/types'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import { isSubTheme } from '@/lib/game/subThemes'

/** Un sous-thème plus petit ne devient jamais thème du jour */
const DAILY_MIN = 10
/** Une époque se propose tous thèmes confondus à partir de ce nombre d'extraits */
const ERA_MIN = 20
/** Les salons proposés sur l'accueil */
export const RECOMMENDATIONS_MAX = 4

export type RecommendationKind =
  | 'daily'
  | 'mine'
  | 'favorite'
  | 'favorites'
  | 'discover'
  | 'era'
  | 'theme'

export interface Recommendation {
  kind: RecommendationKind
  /** Les thèmes du salon (thèmes entiers ou sous-thèmes) */
  categories: Category[]
  /** L'époque d'un salon `era` (« Années 2000 ») */
  era?: string
  /** Extraits trouvés par le joueur dans ce thème (`favorite`) */
  found?: number
}

const dayNumber = (date: Date) =>
  Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)

/** Le thème du jour : un sous-thème qui change chaque jour, le même pour tout le monde. */
export function dailyTheme(summary: BankSummary, date = new Date()): Category | null {
  const candidates = Object.entries(summary.categories)
    .filter(([id, n]) => isSubTheme(id) && n >= DAILY_MIN)
    .map(([id]) => id)
    .sort()
  if (candidates.length === 0) return null
  return candidates[dayNumber(date) % candidates.length]
}

/** Les époques de la banque (« Années 80 »…), avec leurs sous-thèmes et leur total */
function eras(summary: BankSummary): { era: string; categories: Category[]; total: number }[] {
  const byEra = new Map<string, { categories: Category[]; total: number }>()
  for (const [id, n] of Object.entries(summary.categories)) {
    const era = id.split(':')[1]
    if (!era || !/^(Années|Avant) /.test(era) || n <= 0) continue
    const entry = byEra.get(era) ?? { categories: [], total: 0 }
    entry.categories.push(id)
    entry.total += n
    byEra.set(era, entry)
  }
  return [...byEra]
    .filter(([, e]) => e.total >= ERA_MIN)
    .map(([era, e]) => ({ era, ...e }))
    .sort((a, b) => a.era.localeCompare(b.era))
}

/**
 * Les salons recommandés sur l'accueil. Avec des trouvailles (`byTheme`, compte) : le thème du
 * jour, son thème fort, le mélange de ses favoris, un thème jamais réussi. Sinon (ou pour
 * compléter) : une époque tous thèmes confondus, qui change chaque jour, puis les plus gros thèmes.
 * Les thèmes que le joueur a mis en préférés (`chosen`) passent juste après le thème du jour.
 */
export function recommendRooms(
  summary: BankSummary,
  byTheme: Record<string, number> | null | undefined,
  date = new Date(),
  chosen: Category[] = []
): Recommendation[] {
  const themes = categoriesWithQuestions(summary)
  const out: Recommendation[] = []
  const used = new Set<string>()
  const add = (r: Recommendation) => {
    const key = [...r.categories].sort().join('|')
    if (out.length >= RECOMMENDATIONS_MAX || used.has(key) || r.categories.length === 0) return
    used.add(key)
    out.push(r)
  }

  const daily = dailyTheme(summary, date)
  if (daily) add({ kind: 'daily', categories: [daily] })

  const mine = chosen.filter((id) => (summary.categories[id] ?? 0) > 0)
  add({ kind: 'mine', categories: mine })

  const favorites = themes
    .filter((id) => (byTheme?.[id] ?? 0) > 0)
    .sort((a, b) => (byTheme![b] ?? 0) - (byTheme![a] ?? 0))
  if (favorites.length > 0) {
    add({ kind: 'favorite', categories: [favorites[0]], found: byTheme![favorites[0]] })
    if (favorites.length >= 2) add({ kind: 'favorites', categories: favorites.slice(0, 3) })
    const unexplored = themes
      .filter((id) => !favorites.includes(id) && !mine.includes(id))
      .sort((a, b) => summary.categories[b] - summary.categories[a])
    if (unexplored[0]) add({ kind: 'discover', categories: [unexplored[0]] })
  }

  // Un joueur connu : une époque ; un nouveau venu : deux, puis les plus gros thèmes
  const allEras = eras(summary)
  const eraCount = Math.min(allEras.length, favorites.length > 0 ? 1 : 2)
  for (let i = 0; i < eraCount; i++) {
    const e = allEras[(dayNumber(date) + i) % allEras.length]
    add({ kind: 'era', categories: e.categories, era: e.era })
  }

  const biggest = [...themes].sort((a, b) => summary.categories[b] - summary.categories[a])
  for (const id of biggest) add({ kind: 'theme', categories: [id] })
  return out
}
