import { apiRequest } from '@/api/client'

/** Le compte du jeu tel que le serveur le montre (jamais d'id ni de mot de passe) */
export interface GameAccount {
  pseudo: string
  avatar: string
  createdAt: string
}

type AccountReply = { account: GameAccount }

const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })

/** Comptes du jeu : la session est un cookie HttpOnly posé par le serveur */
export const accountApi = {
  me: (): Promise<{ account: GameAccount | null }> => apiRequest('/api/account/me'),
  signup: (pseudo: string, password: string, avatar: string): Promise<AccountReply> =>
    apiRequest('/api/account/signup', post({ pseudo, password, avatar })),
  login: (pseudo: string, password: string): Promise<AccountReply> =>
    apiRequest('/api/account/login', post({ pseudo, password })),
  logout: (): Promise<void> => apiRequest('/api/account/logout', post({})),
  update: (change: { pseudo?: string; avatar?: string }): Promise<AccountReply> =>
    apiRequest('/api/account/me', { method: 'PATCH', body: JSON.stringify(change) }),
}
