import { apiRequest } from '@/api/client'
import type { Question } from '@/types'

/** Un extrait à revoir (A-08) : lien mort, illisible chez un joueur, ou signalé en fin de partie */
export interface LinkIssue {
  key: string
  /** `ok` : le lien marche, seuls des joueurs l'ont signalé */
  status: 'ok' | 'dead' | 'reported'
  checkedAt: string | null
  /** Lecteurs en panne */
  reports?: number
  /** Drapeaux des joueurs */
  flags?: number
  question: Pick<Question, 'id' | 'answer' | 'mediaUrl' | 'category'>
}

export const linksApi = {
  list: (): Promise<LinkIssue[]> => apiRequest<LinkIssue[]>('/api/links'),
  clear: (key: string): Promise<void> =>
    apiRequest<void>(`/api/links/${encodeURIComponent(key)}`, { method: 'DELETE' }),
}
