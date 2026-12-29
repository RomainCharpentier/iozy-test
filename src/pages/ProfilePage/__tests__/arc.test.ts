import { arcPlaces } from '@/pages/ProfilePage/ui/arc'

describe('les couleurs sur le vinyle', () => {
  it('un rang jusqu’à sept, deux au-delà, sans jamais se toucher ni déborder', () => {
    expect(arcPlaces(0)).toEqual([])
    expect(arcPlaces(1)).toEqual([{ x: 0, y: 1, row: 0 }])
    for (const count of [2, 7, 8, 11, 14]) {
      const places = arcPlaces(count)
      expect(places).toHaveLength(count)
      expect(Math.max(...places.map((p) => p.row))).toBe(count > 7 ? 1 : 0)
      places.forEach((p, i) => {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(0.907)
        const next = places[i + 1]
        if (next?.row === p.row) expect(next.x - p.x).toBeGreaterThan(0.3)
      })
    }
  })
})
