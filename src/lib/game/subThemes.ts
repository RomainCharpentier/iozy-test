/**
 * Sous-thèmes (« chansons:Années 80 ») : le serveur range chaque extrait sous ses thèmes et
 * sous `thème:étiquette` pour chacune de ses étiquettes (`server/domain/bank.js`, `themesOf`).
 */
import type { Category, CategoryInfo } from '@/types'

const SEP = ':'
/** Un sous-thème plus petit n'est pas proposé : trop peu pour une partie. */
export const SUB_THEME_MIN = 5

export const parentOf = (id: Category): Category => id.split(SEP)[0]
export const isSubTheme = (id: Category): boolean => id.includes(SEP)
const tagOf = (id: Category) => id.slice(id.indexOf(SEP) + 1)

/** Avant 1980, puis les décennies dans l'ordre, puis les styles par ordre alphabétique. */
function rank(tag: string): number {
  if (tag === 'Avant 1980') return 0
  const decade = tag.match(/^Années (\d+)$/)?.[1]
  return decade ? (decade.length === 2 ? 1900 : 0) + Number(decade) : 10_000
}

/** Les sous-thèmes proposés d'un thème, d'après les nombres d'extraits du résumé. */
export function subThemesOf(parent: Category, counts: Map<string, number> | null): Category[] {
  if (!counts) return []
  return [...counts]
    .filter(([id, n]) => isSubTheme(id) && parentOf(id) === parent && n >= SUB_THEME_MIN)
    .map(([id]) => id)
    .sort((a, b) => rank(tagOf(a)) - rank(tagOf(b)) || tagOf(a).localeCompare(tagOf(b), 'fr'))
}

/** L'étiquette seule d'un sous-thème (« Années 80 »). */
export const subThemeLabel = (id: Category): string => tagOf(id)

/** Le nom d'un thème ou d'un sous-thème (« Chansons · Années 80 »). */
export function themeNameOf(id: Category, names: Record<string, string> | CategoryInfo[]): string {
  const nameOf = (key: string) =>
    Array.isArray(names) ? names.find((c) => c.id === key)?.name : names[key]
  if (!isSubTheme(id)) return nameOf(id) ?? id
  return `${nameOf(parentOf(id)) ?? parentOf(id)} · ${tagOf(id)}`
}
