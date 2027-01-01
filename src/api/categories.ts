import { apiRequest } from '@/api/client'
import type { CategoryInfo } from '@/types'

export const categoriesApi = {
  getAll: async (): Promise<CategoryInfo[]> => {
    return apiRequest<CategoryInfo[]>('/api/categories')
  },

  create: async (category: CategoryInfo): Promise<CategoryInfo> => {
    return apiRequest<CategoryInfo>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(category),
    })
  },

  update: async (categoryId: string, updates: Partial<CategoryInfo>): Promise<CategoryInfo> => {
    return apiRequest<CategoryInfo>(`/api/categories/${encodeURIComponent(categoryId)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    })
  },

  /** Refusé (409, `{ count, shared }`) s'il a des extraits, sauf `withQuestions` */
  delete: async (categoryId: string, withQuestions: boolean): Promise<void> => {
    const query = withQuestions ? '?questions=delete' : ''
    return apiRequest<void>(`/api/categories/${encodeURIComponent(categoryId)}${query}`, {
      method: 'DELETE',
    })
  },
}
