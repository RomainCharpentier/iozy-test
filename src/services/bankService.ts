/**
 * Ce que le jeu sait de la banque sans la lire (F-02) : combien d'extraits par
 * thème, les réponses possibles pour l'autocomplétion, et si cet appareil peut
 * éditer. La banque entière (`GET /api/questions`) est réservée à l'éditeur ;
 * le serveur tire lui-même les extraits d'une partie.
 */
import type { Category } from '@/types'
import { bankApi, type BankSummary } from '@/api'
import { isSubTheme } from '@/lib/game/subThemes'

export type { BankSummary }

/** Serveur muet : le salon relit la banque à ce rythme */
export const BANK_RETRY_MS = 3000

/** Le résumé public ; `null` quand le serveur ne répond pas. */
export async function loadBankSummary(): Promise<BankSummary | null> {
  try {
    return await bankApi.summary()
  } catch {
    return null
  }
}

/** Les thèmes (sans leurs sous-thèmes) qui ont des extraits, du plus fourni au moins fourni. */
export function categoriesWithQuestions(summary: BankSummary): Category[] {
  return Object.entries(summary.categories)
    .filter(([id, count]) => count > 0 && !isSubTheme(id))
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
}

/** Extraits distincts d'une sélection de thèmes (une question à deux thèmes compte une fois). */
export function countForCategories(summary: BankSummary, categories: Category[]): number {
  const wanted = new Set(categories)
  return summary.groups
    .filter((group) => group.categories.some((cat) => wanted.has(cat)))
    .reduce((sum, group) => sum + group.count, 0)
}

/** Extraits disponibles pour ces thèmes ; null si le serveur ne répond pas. */
export async function countAvailable(categories: Category[]): Promise<number | null> {
  if (categories.length === 0) return 0
  const summary = await loadBankSummary()
  return summary && countForCategories(summary, categories)
}

/** Ce que l'autocomplétion propose : titres, et artistes des chansons */
export interface Suggestions {
  titles: string[]
  artists: string[]
}

/** Réponses possibles des thèmes, triées ; vides si le serveur ne répond pas. */
export async function loadSuggestions(categories: Category[]): Promise<Suggestions> {
  if (categories.length === 0) return { titles: [], artists: [] }
  try {
    const { suggestions, artists } = await bankApi.suggestions(categories)
    return { titles: suggestions, artists: artists ?? [] }
  } catch {
    return { titles: [], artists: [] }
  }
}

/** Vrai si cet appareil peut ouvrir l'éditeur (A-12) ; faux si le serveur ne répond pas. */
export async function canEditBank(): Promise<boolean> {
  try {
    return (await bankApi.editorStatus()).canEdit === true
  } catch {
    return false
  }
}
