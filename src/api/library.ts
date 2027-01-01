import { apiRequest } from '@/api/client'
import type { Category, Question } from '@/types'
import type { PlayerLook } from '@/lib/game/types'

/** Un son du jeu, à écouter : ce qu'il est, sa vidéo et sa plage */
export interface Sound {
  video: string
  start: number
  end?: number
  duration?: number
  title: string
  categories: Category[]
  /** Époque et styles */
  tags?: string[]
  song?: string
  artist?: string
  type?: string
  number?: string
  year?: string
  loudness?: number
  volume?: number
}

/** Un son proposé par un joueur, tant qu'un éditeur ne l'a pas ajouté */
export interface Proposal {
  id: string
  mediaUrl: string
  answer: string
  category: Category
  artist?: string
  status: 'pending' | 'accepted' | 'refused'
  createdAt: string
}

/** Vu par l'éditeur ; sans auteur quand son compte n'existe plus */
export interface PendingProposal extends Proposal {
  author: { pseudo: string; look: PlayerLook | null } | null
}

export type NewProposal = Pick<Proposal, 'mediaUrl' | 'answer' | 'category' | 'artist'>

const send = <T>(url: string, body: object = {}) =>
  apiRequest<T>(url, { method: 'POST', body: JSON.stringify(body) })

export const libraryApi = {
  sounds: () => apiRequest<Sound[]>('/api/library'),
  mine: () => apiRequest<Proposal[]>('/api/proposals/mine'),
  propose: (proposal: NewProposal) => send<Proposal>('/api/proposals/mine', proposal),
  withdraw: (id: string) => apiRequest<void>(`/api/proposals/mine/${id}`, { method: 'DELETE' }),
  pending: () => apiRequest<PendingProposal[]>('/api/proposals'),
  accept: (id: string, question: Question) =>
    send<Proposal>(`/api/proposals/${id}/accept`, { question }),
  refuse: (id: string) => send<Proposal>(`/api/proposals/${id}/refuse`),
}
