/**
 * Les extraits de la banque côté éditeur : leur identité, leurs liens à réparer (A-08), le
 * « Annuler » d'une suppression (la corbeille du serveur, A-09) et les réponses proposées à
 * l'import en lot (A-10).
 */
import { linksApi, suggestApi, trashApi, type AnswerSuggestion, type LinkIssue } from '@/api'
import { fieldLabel } from '@/lib/questionFields'
import type { Question, SavedQuestion } from '@/types'

/** L'identité d'un extrait : son id, sinon son lien (anciens extraits) */
export function questionKey(question: Pick<Question, 'id' | 'mediaUrl'>): string {
  return question.id || question.mediaUrl
}

export type { LinkIssue }

/**
 * Les extraits à revoir, par clé : lien mort au contrôle de la nuit (hors du tirage), illisible
 * chez un joueur, ou signalé en fin de partie (encore jouables). Vide si le serveur ne répond pas : le badge est une
 * aide, il ne bloque jamais l'éditeur.
 */
export async function loadLinkIssues(): Promise<Record<string, LinkIssue>> {
  try {
    const list = await linksApi.list()
    return Object.fromEntries(list.map((issue) => [issue.key, issue]))
  } catch {
    return {}
  }
}

const FAULT_LABELS: Record<string, string> = { answer: 'titre', sound: 'son' }

/** Ce que dit le badge d'un extrait, et ce qu'il faut faire */
export function describeLinkIssue(issue: LinkIssue): { label: string; detail: string } {
  if (issue.status === 'dead') {
    return {
      label: 'Lien mort',
      detail:
        'Vidéo retirée, privée ou dont l’intégration est refusée : l’extrait ne sort plus en partie. Supprime-le et réimporte-le avec un autre lien.',
    }
  }
  if (issue.status === 'reported') {
    return {
      label: 'Illisible',
      detail: `Chez un joueur en partie (${issue.reports || 1} fois). Il reste jouable ; le contrôle de la nuit dira s’il est mort.`,
    }
  }
  const flags = issue.flags ?? 1
  const by = `par ${flags} joueur${flags > 1 ? 's' : ''}`
  const faults = Object.keys(issue.faults ?? {}).map(
    (key) => FAULT_LABELS[key] ?? fieldLabel(key).toLowerCase()
  )
  return { label: 'Signalé', detail: [by, faults.join(', ')].filter(Boolean).join(' · ') }
}

/** L'éditeur garde l'extrait tel quel : il n'est plus à revoir */
export const clearLinkIssue = (key: string): Promise<void> => linksApi.clear(key)

/** Remet un extrait supprimé (il reste 30 jours dans la corbeille du serveur) */
export async function restoreFromTrash(id: string): Promise<SavedQuestion> {
  return trashApi.restore(id)
}

// ── Import en lot (A-10) ─────────────────────────────────────────────────────

/** Vidéos par appel (le serveur en prend 50 au plus) */
const BATCH_SIZE = 10

/**
 * Une réponse proposée par vidéo, d'un coup : la première du serveur, l'IA avant les
 * références publiques (Q-07). `null` quand rien n'est proposé ou que l'aide est en panne.
 */
export async function proposeAnswers(
  titles: string[],
  categories: string[]
): Promise<(AnswerSuggestion | null)[]> {
  const proposals: (AnswerSuggestion | null)[] = []
  // L'IA prend quelques secondes par vidéo : des appels courts, dont un raté perd peu
  for (let start = 0; start < titles.length; start += BATCH_SIZE) {
    const chunk = titles.slice(start, start + BATCH_SIZE)
    try {
      const { results } = await suggestApi.batch(chunk.map((title) => ({ title, categories })))
      chunk.forEach((_, i) => {
        const raw = results?.[i]?.suggestions as unknown
        const list = Array.isArray(raw)
          ? (raw as AnswerSuggestion[])
          : ((raw as { suggestions?: AnswerSuggestion[] } | undefined)?.suggestions ?? [])
        proposals.push(list[0] ?? null)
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
