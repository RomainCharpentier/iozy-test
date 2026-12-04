/**
 * Les extraits de la banque côté éditeur : leur identité, le « Annuler » d'une suppression
 * (la corbeille du serveur, A-09) et les réponses proposées à l'import en lot (A-10).
 */
import { suggestApi, trashApi, type AnswerSuggestion } from '@/api'
import type { Question } from '@/types'

/** L'identité d'un extrait : son id, sinon son lien (anciens extraits) */
export function questionKey(question: Pick<Question, 'id' | 'mediaUrl'>): string {
  return question.id || question.mediaUrl
}

/** Remet un extrait supprimé (il reste 30 jours dans la corbeille du serveur) */
export async function restoreFromTrash(id: string): Promise<Question> {
  return trashApi.restore(id)
}

// ── Import en lot (A-10) ─────────────────────────────────────────────────────

/**
 * Une réponse proposée par vidéo, d'un coup (références publiques d'abord, IA en
 * complément : Q-07). `null` quand rien n'est proposé ou que l'aide est en panne.
 */
export async function proposeAnswers(
  titles: string[],
  categories: string[]
): Promise<(AnswerSuggestion | null)[]> {
  const proposals: (AnswerSuggestion | null)[] = []
  // Le serveur prend 50 vidéos par appel
  for (let start = 0; start < titles.length; start += 50) {
    const chunk = titles.slice(start, start + 50)
    try {
      const { results } = await suggestApi.batch(chunk.map((title) => ({ title, categories })))
      chunk.forEach((_, i) => {
        const raw = results?.[i]?.suggestions as unknown
        const list = Array.isArray(raw)
          ? (raw as AnswerSuggestion[])
          : ((raw as { suggestions?: AnswerSuggestion[] } | undefined)?.suggestions ?? [])
        // Les références publiques d'abord, l'IA en complément (Q-07)
        proposals.push(list.find((s) => !isAiSource(s.source)) ?? list[0] ?? null)
      })
    } catch {
      chunk.forEach(() => proposals.push(null))
    }
  }
  return proposals
}

/** Une proposition venue d'un référentiel public est « sûre » ; celle de l'IA est à confirmer. */
export function isConfidentProposal(suggestion: AnswerSuggestion | null): boolean {
  return !!suggestion && !isAiSource(suggestion.source)
}

function isAiSource(source: string | undefined): boolean {
  return /^(ia|ai)$/i.test(source ?? '')
}
