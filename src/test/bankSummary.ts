/**
 * Le résumé public d'une banque factice, calculé comme le serveur
 * (server/domain/bank.js) : les tests gardent leurs banques en questions.
 */
import type { BankSummary } from '@/api/bank'
import type { Question, QuestionsData } from '@/types'

function categoriesOf(q: Question): string[] {
  const raw = Array.isArray(q.category) ? q.category : [q.category]
  return [...new Set(raw.filter((c): c is string => typeof c === 'string' && c.trim() !== ''))]
}

export function summaryOf(bank: Question[] | QuestionsData): BankSummary {
  const all = Array.isArray(bank) ? bank : Object.values(bank).flat()
  const seen = new Set<string>()
  const questions = all.filter((q) => {
    const keys = [q.id ? `id:${q.id}` : '', q.mediaUrl ? `url:${q.mediaUrl}` : ''].filter(Boolean)
    if (keys.some((k) => seen.has(k))) return false
    keys.forEach((k) => seen.add(k))
    return categoriesOf(q).length > 0
  })
  const categories: Record<string, number> = {}
  const groups = new Map<string, { categories: string[]; count: number }>()
  for (const q of questions) {
    const cats = categoriesOf(q).sort()
    cats.forEach((c) => (categories[c] = (categories[c] ?? 0) + 1))
    const key = cats.join('|')
    const group = groups.get(key) ?? { categories: cats, count: 0 }
    group.count += 1
    groups.set(key, group)
  }
  return { total: questions.length, categories, groups: [...groups.values()] }
}
