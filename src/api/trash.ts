import { apiRequest } from '@/api/client'
import type { SavedQuestion } from '@/types'

/** La corbeille du serveur (A-09) : un extrait supprimé y reste 30 jours */
export const trashApi = {
  restore: (id: string): Promise<SavedQuestion> =>
    apiRequest<SavedQuestion>(`/api/trash/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
}
