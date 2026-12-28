import { describe, expect, it } from 'vitest'
import {
  CLASSIC_RULES,
  DEFAULT_RULES,
  describeGame,
  describeRules,
  estimateMinutes,
  rulesBrief,
  formatFoundAt,
  imageBlur,
  readRules,
  secondsUntilHint,
  stepState,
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
    expect(describeRules({ ...DEFAULT_RULES, mode: 'speed' })).toContain('3 essais')
    expect(describeRules(CLASSIC_RULES)).toContain('1 point')
  })

  it('règles en quelques mots, sur la ligne repliée du salon', () => {
    expect(rulesBrief({ ...DEFAULT_RULES, specials: 'never' })).toBe(
      'Classique, indice à mi-chrono'
    )
    expect(rulesBrief({ ...DEFAULT_RULES, specials: 'often', variants: ['steps'] })).toBe(
      'Classique, manches spéciales, indice à mi-chrono'
    )
    expect(rulesBrief({ ...DEFAULT_RULES, specials: 'often', variants: [] })).toBe(
      'Classique, indice à mi-chrono'
    )
    expect(rulesBrief({ ...DEFAULT_RULES, mode: 'speed', attempts: 1, hintAtStart: true })).toBe(
      'Rapidité, 1 essai, indice dès le début'
    )
  })

  it('règle par défaut : classique, indice à mi-chrono', () => {
    expect(DEFAULT_RULES.mode).toBe('classic')
    // Chaque extrait dure le chrono choisi et garde son son : les manches spéciales se demandent
    expect(DEFAULT_RULES.specials).toBe('never')
    expect(DEFAULT_RULES.hintAtStart).toBe(false)
  })

  it('compte à rebours avant l’indice', () => {
    expect(secondsUntilHint(DEFAULT_RULES, 15.3, 20)).toBe(6)
    expect(secondsUntilHint(DEFAULT_RULES, 9, 20)).toBe(0)
    expect(secondsUntilHint({ ...DEFAULT_RULES, hintAtStart: true }, 20, 20)).toBe(0)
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
    expect(describeRules({ ...DEFAULT_RULES, mode: 'speed', attempts: 1 })).toContain(
      '1 seul essai'
    )
  })
})

describe('manches spéciales (X-02)', () => {
  it('par paliers : le son joue 1 s, puis 3 s, puis jusqu’au bout ; 3, 2, puis 1 point', () => {
    // 21 s : trois paliers de 7 s
    expect([0.5, 1.5, 7, 9.5, 10.5, 14].map((t) => stepState(t, 21))).toEqual([
      { step: 0, playing: true, worth: 3 },
      { step: 0, playing: false, worth: 3 },
      { step: 1, playing: true, worth: 2 },
      { step: 1, playing: true, worth: 2 },
      { step: 1, playing: false, worth: 2 },
      { step: 2, playing: true, worth: 1 },
    ])
  })

  it('par paliers : un son parti en retard ou en avance joue sa première seconde, pas plus', () => {
    // Parti 2 s après le départ, puis 0,8 s avant (le « go » précède le départ d'une seconde)
    expect([2.2, 2.9, 3.1].map((t) => stepState(t, 21, t - 2).playing)).toEqual([true, true, false])
    expect([0, 0.1, 0.3].map((t) => stepState(t, 21, t + 0.8).playing)).toEqual([true, true, false])
    // Pas encore parti : rien à couper
    expect(stepState(5, 21, 0).playing).toBe(true)
    expect(stepState(7.5, 21, 5.5)).toEqual({ step: 1, playing: true, worth: 2 })
  })

  it('l’indice d’une manche par paliers attend le troisième, même « dès le début »', () => {
    expect(secondsUntilHint(DEFAULT_RULES, 20, 21, 'steps')).toBe(13)
    expect(secondsUntilHint({ ...DEFAULT_RULES, hintAtStart: true }, 20, 21, 'steps')).toBe(13)
  })

  it('à l’image : de 22 px de flou à 4, jamais net', () => {
    expect([0, 10, 20, 30].map((t) => imageBlur(t, 20))).toEqual([22, 13, 4, 4])
  })

  it('readRules garde la fréquence et les variantes connues', () => {
    const rules = readRules({ mode: 'classic', specials: 'often', variants: ['image', 'envers'] })
    expect(rules.specials).toBe('often')
    expect(rules.variants).toEqual(['image'])
    expect(readRules({ mode: 'classic' }).specials).toBe('never')
    expect(describeRules({ ...DEFAULT_RULES, specials: 'often' })).toContain('manches spéciales')
  })
})
