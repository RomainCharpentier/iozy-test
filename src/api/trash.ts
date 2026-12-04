import { apiRequest } from '@/api/client'
import type { Question } from '@/types'

/** La corbeille du serveur (A-09) : un extrait supprimé y reste 30 jours */
export const trashApi = {
  restore: (id: string): Promise<Question> =>
    apiRequest<Question>(`/api/trash/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
}
