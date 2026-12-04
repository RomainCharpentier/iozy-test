/**
 * Suggestions de réponse (A-03) : quelles réponses proposer pour une saisie, dans quel
 * ordre, et quelle partie de chacune correspond à ce qui est tapé (mise en gras).
 * Même normalisation que la validation : sans accents, majuscules ni ponctuation.
 */
import { normalizeAnswer } from '@/utils/answerNormalization'

/**
 * Classement : la réponse identique à la saisie, puis le début de la réponse, puis le
 * début d'un mot, puis le milieu d'un mot (« aruto » → « Naruto »). -1 = pas de rapport.
 */
function rankOf(answer: string, term: string): number {
  const normalized = normalizeAnswer(answer)
  if (normalized === term) return 0
  if (normalized.startsWith(term)) return 1
  if (normalized.split(/[\s'-]+/).some((word) => word.startsWith(term))) return 2
  return normalized.includes(term) ? 3 : -1
}

export function rankSuggestions(pool: string[], typed: string, limit = 5): string[] {
  const term = normalizeAnswer(typed)
  if (!term) return []
  return pool
    .map((answer, index) => ({ answer, index, rank: rankOf(answer, term) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, limit)
    .map(({ answer }) => answer)
}

/** Un caractère normalisé comme le fait normalizeAnswer ('' s'il disparaît) */
function normalizeChar(char: string): string {
  if (/\s/.test(char)) return ' '
  return normalizeAnswer(char)
}

/**
 * La partie de `answer` qui correspond à la saisie, en indices de la chaîne d'origine
 * (accents et ponctuation compris) ; null si rien ne correspond.
 */
export function matchRange(answer: string, typed: string): [number, number] | null {
  const term = normalizeAnswer(typed)
  if (!term) return null
  let normalized = ''
  const origin: number[] = []
  for (let i = 0; i < answer.length; i++) {
    const piece = normalizeChar(answer[i])
    // Espaces répétés : un seul, comme normalizeAnswer
    if (piece === ' ' && normalized.endsWith(' ')) continue
    for (const c of piece) {
      normalized += c
      origin.push(i)
    }
  }
  const at = normalized.indexOf(term)
  if (at < 0) return null
  return [origin[at], origin[at + term.length - 1] + 1]
}
