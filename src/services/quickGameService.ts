/**
 * Partie rapide : une partie lancée en un clic depuis « On joue ? », sans
 * passer par le choix des thèmes. Réglages par défaut : toute la banque de
 * questions (tous les thèmes qui en ont) et dix extraits. Le salon
 * reste le même que pour une partie choisie : l'hôte partage le lien et lance.
 *
 * Le client ne lit plus la banque (F-02) : le résumé public lui dit combien
 * d'extraits il y a par thème, le serveur tire lui-même les extraits.
 */
import type { Category } from '@/types'
import { loadBankSummary, categoriesWithQuestions, type BankSummary } from '@/services/bankService'

/** Nombre d'extraits d'une partie rapide (borné par la taille de la banque). */
export const QUICK_GAME_QUESTION_COUNT = 10

export interface QuickGameSetup {
  categories: Category[]
  questionCount: number
}

/**
 * Prépare une partie rapide : tous les thèmes, le nombre d'extraits du format choisi
 * (dix par défaut), borné par la banque. `null` quand rien n'est jouable.
 */
export function buildQuickGame(
  summary: BankSummary,
  questionCount: number = QUICK_GAME_QUESTION_COUNT
): QuickGameSetup | null {
  if (summary.total === 0) return null
  const categories = categoriesWithQuestions(summary)
  if (categories.length === 0) return null
  return {
    categories,
    questionCount: Math.min(questionCount, summary.total),
  }
}

/** Lit le résumé de la banque ; `null` quand le serveur ne répond pas. */
export const loadQuestionBank = loadBankSummary
