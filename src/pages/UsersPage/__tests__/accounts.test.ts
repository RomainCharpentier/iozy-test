import { expect, it } from 'vitest'
import { dayOf, lastSeen, matches } from '@/pages/UsersPage/accounts'
import type { AdminAccount } from '@/services/adminService'

const now = new Date(2026, 11, 29, 10)
const at = (day: number, hour = 23) => new Date(2026, 11, day, hour).toISOString()

it('dit le jour, et cherche sans casse ni accents', () => {
  expect([dayOf(at(29, 1), now), dayOf(at(28), now), dayOf(at(26), now)]).toEqual([
    'Aujourd’hui',
    'Hier',
    '26 décembre',
  ])
  expect(dayOf(new Date(2025, 0, 2).toISOString(), now)).toBe('2 janvier 2025')
  expect([matches('Léa B', ' lea'), matches('Léa', 'max')]).toEqual([true, false])
})

it('le bannissement, puis le chat coupé, passent avant la dernière venue', () => {
  const seen = (over: Partial<AdminAccount>) =>
    lastSeen(
      { ban: null, chat: true, lastLoginAt: null, createdAt: at(3), ...over } as AdminAccount,
      now
    ).text
  expect(seen({ ban: { until: at(31, 9) }, chat: false })).toBe('Banni 2 jours')
  expect(seen({ ban: { until: null } })).toBe('Banni')
  expect(seen({ chat: false, lastLoginAt: at(28) })).toBe('Sans chat')
  expect(seen({ lastLoginAt: at(28) })).toBe('Hier')
  expect(seen({})).toBe('Inscrit le 3 décembre')
  expect(seen({ createdAt: at(28) })).toBe('Inscrit hier')
})
