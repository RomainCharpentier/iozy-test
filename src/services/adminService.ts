/**
 * La gestion des joueurs (comptes admin) : liste, pseudo, rôle, mot de passe, sessions, paquet
 * offert, chat, bannissement, suppression. Les pages passent par ici, jamais par `api/`.
 */
import { adminApi, type AccountRole, type AdminAccount, type BanDays } from '@/api/admin'

export type { AccountRole, AdminAccount, BanDays }

/** Les rôles affichés : l'éditeur gère la banque de sons, l'admin aussi, plus les joueurs */
export const ROLE_LABELS: Record<AccountRole, string> = {
  joueur: 'Joueur',
  editeur: 'Éditeur',
  admin: 'Admin',
}

export async function loadAccounts(): Promise<AdminAccount[]> {
  return (await adminApi.accounts()).accounts
}

export async function renameAccount(id: string, pseudo: string) {
  return (await adminApi.update(id, { pseudo: pseudo.trim() })).account
}

export async function setAccountRole(id: string, role: AccountRole) {
  return (await adminApi.update(id, { role })).account
}

export async function resetAccountPassword(id: string, password: string) {
  return (await adminApi.setPassword(id, password)).account
}

export async function logoutAccountEverywhere(id: string) {
  return (await adminApi.logoutEverywhere(id)).account
}

export async function givePack(id: string) {
  return (await adminApi.givePack(id)).account
}

export async function setAccountChat(id: string, chat: boolean) {
  return (await adminApi.update(id, { chat })).account
}

export async function banAccount(id: string, days: BanDays) {
  return (await adminApi.ban(id, days)).account
}

export async function unbanAccount(id: string) {
  return (await adminApi.unban(id)).account
}

export function deleteAccount(id: string): Promise<void> {
  return adminApi.remove(id)
}
