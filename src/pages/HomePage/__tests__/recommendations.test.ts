import { describe, expect, it } from 'vitest'
import { dailyTheme } from '@/pages/HomePage/recommendations'

const summary = (categories: Record<string, number>) => ({ total: 100, categories, groups: [] })

describe('thème du jour', () => {
  it('un sous-thème d’au moins 10 extraits, le même toute la journée, un autre le lendemain', () => {
    const s = summary({
      chansons: 50,
      'chansons:Rock': 12,
      'films:Années 80': 15,
      'jeux:Années 90': 4,
    })
    const day = new Date(2026, 11, 21, 8)
    expect(['chansons:Rock', 'films:Années 80']).toContain(dailyTheme(s, day))
    expect(dailyTheme(s, new Date(2026, 11, 21, 23))).toBe(dailyTheme(s, day))
    expect(dailyTheme(s, new Date(2026, 11, 22, 8))).not.toBe(dailyTheme(s, day))
  })

  it('aucun sous-thème assez grand : pas de thème du jour', () => {
    expect(dailyTheme(summary({ films: 30, 'films:Rock': 3 }))).toBeNull()
  })
})
