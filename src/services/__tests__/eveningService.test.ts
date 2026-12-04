import { describe, it, expect } from 'vitest'
import {
  checkEveningTitle,
  describeDifficulty,
  describeEveningSize,
  describeFlags,
  describeSource,
  extractHighlights,
  fastestOf,
  type EveningGame,
} from '@/services/eveningService'

const game: EveningGame = {
  endedAt: '2026-12-24T21:00:00.000Z',
  mode: 'speed',
  source: { categories: ['anime', 'film'] },
  questionCount: 3,
  ranking: [
    { participant: 'a', score: 180, rank: 1 },
    { participant: 'b', score: 90, rank: 2 },
  ],
  extracts: [
    {
      answer: 'Naruto',
      category: 'anime',
      foundBy: ['a', 'b'],
      fastest: { participant: 'a', ms: 2400 },
    },
    { answer: 'Bleach', category: 'anime', foundBy: [], fastest: null },
    {
      answer: 'Titanic',
      category: 'film',
      foundBy: ['b'],
      fastest: { participant: 'b', ms: 1800 },
    },
  ],
}

describe('les soirées (N-02)', () => {
  it('nomme une soirée : ni vide ni plus de 60 caractères', () => {
    expect(checkEveningTitle('  ')).toMatch(/nom/)
    expect(checkEveningTitle('x'.repeat(61))).toMatch(/60/)
    expect(checkEveningTitle('Noël 2026')).toBeNull()
  })

  it('dit la taille et la source', () => {
    expect(describeEveningSize(1, 1)).toBe('1 partie · 1 joueur')
    expect(describeEveningSize(4, 5)).toBe('4 parties · 5 joueurs')
    expect(describeSource({ packs: ['Disney'] })).toBe('Disney')
    expect(describeSource({ categories: [] })).toBe('Toute la banque')
    expect(describeSource(game.source, (id) => id.toUpperCase())).toBe('ANIME · FILM')
  })

  it('trouve les moments : personne, tout le monde, le plus rapide', () => {
    const { nobody, everybody } = extractHighlights(game)
    expect(nobody.map((e) => e.answer)).toEqual(['Bleach'])
    expect(everybody.map((e) => e.answer)).toEqual(['Naruto'])
    expect(fastestOf(game)).toEqual({ participant: 'b', ms: 1800, answer: 'Titanic' })
  })
})

describe('la difficulté des extraits (D-02)', () => {
  it('ne dit rien sans assez de parties', () => {
    expect(describeDifficulty(undefined)).toBeNull()
    expect(
      describeDifficulty({ plays: 1, rate: 1, avgMs: null, label: null, flags: [] })
    ).toBeNull()
  })

  it('dit le niveau et le taux, et les signalements', () => {
    const d = {
      plays: 6,
      rate: 0.333,
      avgMs: 9000,
      label: 'expert' as const,
      flags: ['introuvable' as const],
    }
    expect(describeDifficulty(d)).toBe('Expert · 33 % trouvé')
    expect(describeFlags(d)[0]).toMatch(/Introuvable/)
  })
})
