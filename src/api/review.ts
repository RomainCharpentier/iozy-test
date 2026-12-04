import { apiRequest } from '@/api/client'

/** Une écriture acceptée par un hôte en soirée, en attente de l'éditeur (A-02) */
export interface ReviewItem {
  id: string
  /** id de l'extrait (ou son mediaUrl) */
  questionId: string
  answer: string
  text: string
  createdAt: string
}

export const reviewApi = {
  list: async (): Promise<ReviewItem[]> => apiRequest<ReviewItem[]>('/api/review'),
  remove: async (id: string): Promise<void> =>
    apiRequest<void>(`/api/review/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}
