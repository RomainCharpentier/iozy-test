/**
 * La gestion des joueurs (comptes admin) : liste, pseudo, rôle, mot de passe, sessions,
 * suppression. Les pages passent par ici, jamais par `api/`.
 */
import { adminApi, type AdminAccount } from '@/api/admin'

export type { AdminAccount }

export async function loadAccounts(): Promise<AdminAccount[]> {
  return (await adminApi.accounts()).accounts
}

export async function renameAccount(id: string, pseudo: string) {
  return (await adminApi.update(id, { pseudo: pseudo.trim() })).account
}

export async function setAccountRole(id: string, admin: boolean) {
  return (await adminApi.update(id, { role: admin ? 'admin' : 'joueur' })).account
}

export async function resetAccountPassword(id: string, password: string) {
  return (await adminApi.setPassword(id, password)).account
}

export async function logoutAccountEverywhere(id: string) {
  return (await adminApi.logoutEverywhere(id)).account
}

export function deleteAccount(id: string): Promise<void> {
  return adminApi.remove(id)
}
