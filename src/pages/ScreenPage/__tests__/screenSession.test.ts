import { describe, it, expect } from 'vitest'
import { rankPlayers, secondsLeft } from '@/pages/ScreenPage/useScreenSession'

describe("l'écran du salon (N-03)", () => {
  it('chrono : arrondi au-dessus, figé en pause, jamais négatif', () => {
    expect(secondsLeft({ deadline: 10_500, frozenMs: null }, 1_000)).toBe(10)
    expect(secondsLeft({ deadline: 10_400, frozenMs: null }, 1_000)).toBe(10)
    expect(secondsLeft({ deadline: 500, frozenMs: null }, 1_000)).toBe(0)
    expect(secondsLeft({ deadline: 99_000, frozenMs: 4_200 }, 1_000)).toBe(5)
    expect(secondsLeft({ deadline: null, frozenMs: null }, 1_000)).toBeNull()
  })

  it("classement : par score, sans l'animateur", () => {
    const ranked = rankPlayers([
      { id: 'a', name: 'Alice', score: 10 },
      { id: 'h', name: 'Hôte', score: 0, isAnimator: true },
      { id: 'b', name: 'Bob', score: 30 },
      { id: 'c', name: 'Chloé', score: 10 },
    ])
    expect(ranked.map((p) => p.id)).toEqual(['b', 'a', 'c'])
  })
})
