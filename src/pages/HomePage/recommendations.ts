import type { Category } from '@/types'
import type { BankSummary } from '@/services/bankService'
import { isSubTheme } from '@/lib/game/subThemes'

/** Un sous-thème plus petit ne devient jamais thème du jour */
const DAILY_MIN = 10

const dayNumber = (date: Date) =>
  Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)

/** Le thème du jour : un sous-thème qui change chaque jour, le même pour tout le monde. */
export function dailyTheme(summary: BankSummary, date = new Date()): Category | null {
  const candidates = Object.entries(summary.categories)
    .filter(([id, n]) => isSubTheme(id) && n >= DAILY_MIN)
    .map(([id]) => id)
    .sort()
  if (candidates.length === 0) return null
  return candidates[dayNumber(date) % candidates.length]
}
