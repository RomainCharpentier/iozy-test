import { describe, expect, it } from 'vitest'
import { dailyTheme, recommendRooms } from '@/pages/HomePage/recommendations'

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

describe('salons recommandés', () => {
  const bank = summary({
    chansons: 60,
    'chansons:Années 80': 20,
    'chansons:Rock': 12,
    films: 40,
    'films:Années 80': 10,
    jeux: 30,
    'jeux:Années 2000': 25,
    series: 10,
  })
  const day = new Date(2026, 11, 21, 8)

  it('un joueur connu : son thème fort, ses favoris, un thème jamais réussi', () => {
    const recs = recommendRooms(bank, { films: 9, jeux: 4, chansons: 1 }, day)
    expect(recs.map((r) => r.kind)).toEqual(['daily', 'favorite', 'favorites', 'discover'])
    expect(recs[1]).toMatchObject({ categories: ['films'], found: 9 })
    expect(recs[2].categories).toEqual(['films', 'jeux', 'chansons'])
    expect(recs[3].categories).toEqual(['series'])
  })

  it('un nouveau venu : le thème du jour, des époques tous thèmes, puis les plus gros thèmes', () => {
    const recs = recommendRooms(bank, null, day)
    expect(recs).toHaveLength(4)
    expect(recs[0].kind).toBe('daily')
    const eras = recs.filter((r) => r.kind === 'era')
    expect(eras.map((r) => r.era).sort()).toEqual(['Années 2000', 'Années 80'])
    expect(eras.find((r) => r.era === 'Années 80')?.categories.sort()).toEqual([
      'chansons:Années 80',
      'films:Années 80',
    ])
    expect(recs[3]).toMatchObject({ kind: 'theme', categories: ['chansons'] })
  })

  it('jamais deux fois le même salon, même sans sous-thème', () => {
    const recs = recommendRooms(summary({ films: 12, animes: 3 }), { films: 2 }, day)
    expect(recs.map((r) => r.categories.join())).toEqual(['films', 'animes'])
    expect(recs.map((r) => r.kind)).toEqual(['favorite', 'discover'])
  })

  it('les thèmes préférés passent juste après le thème du jour, en un salon', () => {
    const recs = recommendRooms(bank, null, day, ['jeux', 'series', 'inconnu'])
    expect(recs[0].kind).toBe('daily')
    expect(recs[1]).toEqual({ kind: 'mine', categories: ['jeux', 'series'] })
    expect(recs).toHaveLength(4)
  })
})
