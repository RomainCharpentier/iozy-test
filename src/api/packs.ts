import { apiRequest } from '@/api/client'
import type { Question } from '@/types'

export type PackTone = 'rose' | 'violet' | 'cyan' | 'ambre' | 'vert'

export interface PackCover {
  emoji: string
  tone: PackTone
}

/** Un pack tel que tout le monde le voit (N-01) : des nombres, jamais une réponse. */
export interface PackSummary {
  id: string
  name: string
  description: string
  cover: PackCover
  /** Extraits jouables (présents, avec un thème, lien pas mort) */
  count: number
  categories: string[]
  updatedAt: string
}

/** Un pack complet, pour qui l'édite */
export interface Pack {
  id: string
  name: string
  description: string
  cover: PackCover
  questionIds: string[]
  createdAt: string
  updatedAt: string
}

export interface PackDetail extends Pack {
  /** Dans l'ordre de `questionIds` */
  questions: Question[]
  /** Identifiants absents de la banque (à la corbeille, ou supprimés) */
  missing: string[]
}

export type PackInput = Pick<Pack, 'name'> &
  Partial<Pick<Pack, 'description' | 'cover' | 'questionIds' | 'updatedAt'>>

export const packsApi = {
  list: (): Promise<PackSummary[]> => apiRequest<PackSummary[]>('/api/packs'),
  get: (id: string): Promise<PackDetail> =>
    apiRequest<PackDetail>(`/api/packs/${encodeURIComponent(id)}`),
  create: (pack: PackInput): Promise<Pack> =>
    apiRequest<Pack>('/api/packs', { method: 'POST', body: JSON.stringify(pack) }),
  update: (id: string, pack: PackInput): Promise<Pack> =>
    apiRequest<Pack>(`/api/packs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(pack),
    }),
  remove: (id: string): Promise<void> =>
    apiRequest<void>(`/api/packs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

/** Un extrait mis à la corbeille (A-09) : gardé 30 jours */
export interface TrashEntry {
  id: string
  question: Question
  deletedAt: string
}

export const trashApi = {
  list: (): Promise<TrashEntry[]> => apiRequest<TrashEntry[]>('/api/trash'),
  restore: (id: string): Promise<Question> =>
    apiRequest<Question>(`/api/trash/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  purge: (id: string): Promise<void> =>
    apiRequest<void>(`/api/trash/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

/** Un lien à réparer (A-08) : mort au contrôle, ou signalé par un joueur en partie */
export interface LinkIssue {
  key: string
  status: 'dead' | 'reported'
  checkedAt: string
  reports?: number
  question: Pick<Question, 'id' | 'answer' | 'mediaUrl' | 'category'>
}

export const linksApi = {
  list: (): Promise<LinkIssue[]> => apiRequest<LinkIssue[]>('/api/links'),
  check: (): Promise<{ checked: number; dead: number }> =>
    apiRequest<{ checked: number; dead: number }>('/api/links/check', { method: 'POST' }),
  dismiss: (key: string): Promise<void> =>
    apiRequest<void>(`/api/links/${encodeURIComponent(key)}`, { method: 'DELETE' }),
}
