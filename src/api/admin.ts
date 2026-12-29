import { apiRequest } from '@/api/client'
import type { PlayerLook } from '@/lib/game/types'

/** Rôles emboîtés : l'éditeur gère la banque de sons, l'admin aussi, plus les joueurs */
export type AccountRole = 'joueur' | 'editeur' | 'admin'

/** Un compte vu par un admin (jamais d'empreinte de mot de passe) */
export interface AdminAccount {
  id: string
  pseudo: string
  createdAt: string
  level: number
  games: number
  wins: number
  /** Paquets à ouvrir */
  packs: number
  role: AccountRole
  admin: boolean
  /** Admin par la configuration du serveur : son rôle ne se retire pas d'ici */
  adminByEnv: boolean
  /** Sessions ouvertes (appareils connectés) */
  sessions: number
  /** Dernière connexion connue (celle d'une session encore ouverte), sinon null */
  lastLoginAt: string | null
  look: PlayerLook
  /** Banni en ce moment : jusqu'à `until`, ou pour toujours (null) */
  ban: { until: string | null } | null
  /** Faux : le chat lui est coupé */
  chat: boolean
}

/** Durée d'un bannissement en jours ; null = toujours */
export type BanDays = 1 | 7 | null

type AccountReply = { account: AdminAccount }

const json = (method: string, body?: unknown) => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

/** Gestion des joueurs : réservée aux comptes admin (le serveur vérifie la session) */
export const adminApi = {
  accounts: (): Promise<{ accounts: AdminAccount[] }> => apiRequest('/api/admin/accounts'),
  update: (
    id: string,
    change: { pseudo?: string; role?: AccountRole; chat?: boolean }
  ): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}`, json('PATCH', change)),
  setPassword: (id: string, password: string): Promise<AccountReply> =>
    apiRequest(
      `/api/admin/accounts/${encodeURIComponent(id)}/password`,
      json('POST', { password })
    ),
  logoutEverywhere: (id: string): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}/logout`, json('POST', {})),
  givePack: (id: string): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}/packs`, json('POST', {})),
  ban: (id: string, days: BanDays): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}/ban`, json('POST', { days })),
  unban: (id: string): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}/ban`, json('DELETE')),
  remove: (id: string): Promise<void> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}`, json('DELETE')),
}
