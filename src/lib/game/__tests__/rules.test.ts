import { describe, expect, it } from 'vitest'
import {
  CLASSIC_RULES,
  DEFAULT_RULES,
  describeGame,
  describeRules,
  estimateMinutes,
  formatFoundAt,
  isHintVisible,
  readRules,
} from '@/lib/game/rules'
import { getSkipButtonState } from '@/pages/GamePage/question/skipButton'

describe('règles de partie (phase 2)', () => {
  it('readRules : un message sans règles garde la règle classique, le reste complète', () => {
    expect(readRules(undefined)).toEqual(CLASSIC_RULES)
    expect(readRules({ mode: 'speed' })).toEqual({ ...CLASSIC_RULES, mode: 'speed' })
    expect(readRules({ mode: 'turbo', typingHelp: false })).toEqual({
      ...CLASSIC_RULES,
      typingHelp: false,
    })
    expect(readRules(DEFAULT_RULES)).toEqual(DEFAULT_RULES)
  })

  it('durée estimée : transition, chrono et révélation de 8 s par extrait', () => {
    // 10 × (3 + 1 + 20 + 8) = 320 s ≈ 5 min
    expect(estimateMinutes(10, 20)).toBe(5)
    expect(estimateMinutes(1, 10)).toBe(1)
  })

  it('résumé de la partie : extraits, thèmes (trois au plus), durée', () => {
    expect(
      describeGame({ questionCount: 10, themeNames: ['Animes', 'Films'], timeLimitSeconds: 20 })
    ).toBe('10 extraits · Animes, Films · environ 5 min')
    expect(
      describeGame({
        questionCount: 1,
        themeNames: ['A', 'B', 'C', 'D', 'E'],
        timeLimitSeconds: 20,
      })
    ).toBe('1 extrait · A, B, C et 2 autres · environ 1 min')
    expect(
      describeGame({
        questionCount: 1,
        themeNames: ['A', 'B', 'C', 'D', 'E'],
        timeLimitSeconds: 20,
        totalThemes: 5,
      })
    ).toBe('1 extrait · tous les thèmes · environ 1 min')
  })

  it('temps de trouvaille : « moins de 0,1 s » sous 100 ms', () => {
    expect(formatFoundAt(40)).toBe('moins de 0,1 s')
  })

  it('règle annoncée en une ligne', () => {
    expect(describeRules(DEFAULT_RULES)).toContain('3 essais')
    expect(describeRules(CLASSIC_RULES)).toContain('1 point')
  })

  it('indice : à mi-chrono en rapidité, dès le début sinon, toujours au reveal', () => {
    const at = (secondsRemaining: number, rules = DEFAULT_RULES, isReveal = false) =>
      isHintVisible({ rules, isReveal, secondsRemaining, totalSeconds: 20 })
    expect(at(15)).toBe(false)
    expect(at(10)).toBe(true)
    expect(at(15, { ...DEFAULT_RULES, hintAtStart: true })).toBe(true)
    expect(at(15, CLASSIC_RULES)).toBe(true)
    expect(at(20, DEFAULT_RULES, true)).toBe(true)
  })

  it('temps de réponse à la française', () => {
    expect(formatFoundAt(3400).replace(/\s/g, ' ')).toBe('3,4 s')
    expect(formatFoundAt(2000).replace(/\s/g, ' ')).toBe('2,0 s')
  })
})

describe('bouton « Suivant » à la majorité (A-05)', () => {
  const base = { isReveal: true, ready: true, votes: 1, total: 3 }

  it('après le vote, le compteur se rapporte aux voix suffisantes', () => {
    const state = getSkipButtonState({ ...base, hasVoted: true, needed: 2 })
    expect(state.shortLabel).toBe('1/2')
    expect(state.title).toContain('2 voix suffisent')
  })

  it('sans seuil : tout le monde doit voter, comme avant', () => {
    const state = getSkipButtonState({ ...base, hasVoted: true })
    expect(state.shortLabel).toBe('1/3')
    expect(state.title).toContain('en attente des autres joueurs')
  })
})

describe('nombre d’essais', () => {
  it('readRules garde 1, 3 ou 5, sinon la valeur de repli', () => {
    expect(readRules({ mode: 'speed', attempts: 5 }).attempts).toBe(5)
    expect(readRules({ mode: 'speed', attempts: 4 }).attempts).toBe(3)
    expect(describeRules({ ...DEFAULT_RULES, attempts: 1 })).toContain('1 seul essai')
  })
})
