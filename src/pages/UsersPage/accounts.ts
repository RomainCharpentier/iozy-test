import type { AdminAccount } from '@/services/adminService'

const DAY_MS = 24 * 60 * 60 * 1000

export const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** La recherche ignore la casse et les accents, comme les pseudos */
export const matches = (pseudo: string, query: string) =>
  plain(pseudo).includes(plain(query.trim()))

export function dayOf(iso: string, now = new Date()) {
  const date = new Date(iso)
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(date)) / DAY_MS)
  if (days === 0) return 'Aujourd’hui'
  if (days === 1) return 'Hier'
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** Banni, sans chat, sinon la dernière connexion connue, sinon l'inscription */
export function lastSeen({ ban, chat, lastLoginAt, createdAt }: AdminAccount, now = new Date()) {
  if (ban) {
    if (!ban.until) return { text: 'Banni', alert: true }
    const days = Math.max(1, Math.ceil((Date.parse(ban.until) - now.getTime()) / DAY_MS))
    return { text: `Banni ${days} jour${days > 1 ? 's' : ''}`, alert: true }
  }
  if (!chat) return { text: 'Sans chat', alert: true }
  if (lastLoginAt) return { text: dayOf(lastLoginAt, now), alert: false }
  const day = dayOf(createdAt, now)
  return { text: `Inscrit ${/^\d/.test(day) ? 'le ' : ''}${day.toLowerCase()}`, alert: false }
}
