import { apiRequest } from '@/api/client'
import type { Category } from '@/types'

/** Résumé public de la banque : des nombres, jamais une réponse (F-02). */
export interface BankSummary {
  /** Extraits jouables distincts */
  total: number
  /** Extraits par thème (une question à deux thèmes compte dans les deux) */
  categories: Record<string, number>
  /** Extraits par combinaison exacte de thèmes : de quoi compter n'importe quelle sélection */
  groups: { categories: Category[]; count: number }[]
}

export const bankApi = {
  summary: (): Promise<BankSummary> => apiRequest<BankSummary>('/api/bank/summary'),

  /** Réponses possibles des thèmes et artistes de leurs chansons, triés (autocomplétion de la partie) */
  suggestions: (categories: Category[]): Promise<{ suggestions: string[]; artists?: string[] }> =>
    apiRequest<{ suggestions: string[]; artists?: string[] }>(
      `/api/bank/suggestions?categories=${encodeURIComponent(categories.join(','))}`
    ),

  /** L'éditeur est-il ouvert à cet appareil ? (A-12) */
  editorStatus: (): Promise<{ canEdit: boolean }> =>
    apiRequest<{ canEdit: boolean }>('/api/editor/status'),
}
