/**
 * Partie rapide : les réglages par défaut (toute la banque, tous thèmes, 10 extraits),
 * calculés depuis le résumé public de la banque (F-02), sans une seule question.
 */
import { vi, beforeEach } from 'vitest'
import type { Question } from '@/types'
import { summaryOf } from '@/test/bankSummary'

const { summary, suggestions } = vi.hoisted(() => ({ summary: vi.fn(), suggestions: vi.fn() }))

vi.mock('@/api', () => ({
  bankApi: { summary, suggestions },
  ApiError: class ApiError extends Error {},
}))

import {
  QUICK_GAME_QUESTION_COUNT,
  buildQuickGame,
  loadQuestionBank,
} from '@/services/quickGameService'
import { countForCategories, loadSuggestions } from '@/services/bankService'

const q = (id: string, category: Question['category']): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://youtu.be/${id}`,
  answer: id,
})

describe('buildQuickGame', () => {
  it('dix extraits par défaut, quand la banque en a assez', () => {
    const setup = buildQuickGame(
      summaryOf(Array.from({ length: 30 }, (_, i) => q(`q${i}`, 'animes')))
    )
    expect(QUICK_GAME_QUESTION_COUNT).toBe(10)
    expect(setup?.questionCount).toBe(10)
    expect(setup?.categories).toEqual(['animes'])
  })

  it('borne le nombre d’extraits à la taille de la banque', () => {
    const setup = buildQuickGame(summaryOf([q('a', 'films'), q('b', 'films'), q('c', 'jeux')]))
    expect(setup?.questionCount).toBe(3)
  })

  it('prend tous les thèmes présents, multi-thèmes compris, sans doublon', () => {
    const bank = [q('a', 'films'), q('b', ['animes', 'chansons']), q('c', 'films')]
    expect([...(buildQuickGame(summaryOf(bank))?.categories ?? [])].sort()).toEqual([
      'animes',
      'chansons',
      'films',
    ])
  })

  it('compte une question rangée dans deux thèmes une seule fois', () => {
    const dup = q('a', 'films')
    expect(buildQuickGame(summaryOf([dup, { ...dup, category: 'series' }]))?.questionCount).toBe(1)
  })

  it('rien à jouer quand la banque est vide', () => {
    expect(buildQuickGame(summaryOf([]))).toBeNull()
    expect(buildQuickGame(summaryOf([q('a', ''), q('b', [])]))).toBeNull()
  })
})

describe('countForCategories', () => {
  it('compte les extraits distincts d’une sélection, multi-thèmes compris', () => {
    const s = summaryOf([
      q('a', 'films'),
      q('b', ['films', 'jeux']),
      q('c', 'jeux'),
      q('d', 'animes'),
    ])
    expect(countForCategories(s, ['films'])).toBe(2)
    expect(countForCategories(s, ['films', 'jeux'])).toBe(3)
    expect(countForCategories(s, ['séries'])).toBe(0)
  })
})

describe('loadQuestionBank et loadSuggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renvoie le résumé, null quand le serveur ne répond pas', async () => {
    summary.mockResolvedValue(summaryOf([q('a', 'films')]))
    expect((await loadQuestionBank())?.total).toBe(1)
    summary.mockRejectedValue(new Error('réseau'))
    expect(await loadQuestionBank()).toBeNull()
  })

  it('suggestions : vides sans thème ou sans serveur', async () => {
    const none = { titles: [], artists: [] }
    expect(await loadSuggestions([])).toEqual(none)
    expect(suggestions).not.toHaveBeenCalled()
    suggestions.mockResolvedValue({ suggestions: ['Africa', 'Naruto'], artists: ['Toto'] })
    expect(await loadSuggestions(['films'])).toEqual({
      titles: ['Africa', 'Naruto'],
      artists: ['Toto'],
    })
    suggestions.mockRejectedValue(new Error('réseau'))
    expect(await loadSuggestions(['films'])).toEqual(none)
  })
})
