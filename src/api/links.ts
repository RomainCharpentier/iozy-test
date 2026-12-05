import { apiRequest } from '@/api/client'
import type { Question } from '@/types'

/** Un lien à réparer (A-08) : mort au contrôle, ou signalé par un joueur en partie */
export interface LinkIssue {
  key: string
  status: 'dead' | 'reported'
  checkedAt: string | null
  reports?: number
  question: Pick<Question, 'id' | 'answer' | 'mediaUrl' | 'category'>
}

export const linksApi = {
  list: (): Promise<LinkIssue[]> => apiRequest<LinkIssue[]>('/api/links'),
}
