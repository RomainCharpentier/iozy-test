import { apiRequest } from '@/api/client'

/** Un compte vu par un admin (jamais d'empreinte de mot de passe) */
export interface AdminAccount {
  id: string
  pseudo: string
  createdAt: string
  level: number
  games: number
  wins: number
  admin: boolean
  /** Admin par la configuration du serveur : son rôle ne se retire pas d'ici */
  adminByEnv: boolean
  /** Sessions ouvertes (appareils connectés) */
  sessions: number
}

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
    change: { pseudo?: string; role?: 'admin' | 'joueur' }
  ): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}`, json('PATCH', change)),
  setPassword: (id: string, password: string): Promise<AccountReply> =>
    apiRequest(
      `/api/admin/accounts/${encodeURIComponent(id)}/password`,
      json('POST', { password })
    ),
  logoutEverywhere: (id: string): Promise<AccountReply> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}/logout`, json('POST', {})),
  remove: (id: string): Promise<void> =>
    apiRequest(`/api/admin/accounts/${encodeURIComponent(id)}`, json('DELETE')),
}
