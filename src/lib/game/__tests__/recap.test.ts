import { describe, expect, it } from 'vitest'
import {
  describeFields,
  fastestOf,
  momentsOf,
  replayStartOf,
  selfResultOf,
  type GameRecap,
  type RecapRound,
} from '@/lib/game/recap'
import { parseAliases } from '@/lib/questionAliases'

const round = (index: number, over: Partial<RecapRound> = {}): RecapRound => ({
  index,
  questionId: `q${index}`,
  answer: `Extrait ${index + 1}`,
  mediaUrl: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
  found: [],
  foundAt: {},
  roundPoints: {},
  answers: {},
  scores: {},
  ...over,
})

const players = [
  { id: 'lea', name: 'Léa' },
  { id: 'hugo', name: 'Hugo' },
  { id: 'me', name: 'Romain' },
]

describe('récapitulatif de fin de partie (A-04)', () => {
  it('le plus rapide d’un extrait et ce que j’ai fait', () => {
    const r = round(0, {
      found: ['lea', 'hugo'],
      foundAt: { lea: 1900, hugo: 4400 },
      roundPoints: { lea: 117, hugo: 87 },
      answers: { me: 'Furuba' },
    })
    expect(fastestOf(r)).toEqual({ playerId: 'lea', atMs: 1900 })
    expect(selfResultOf(r, 'lea')).toEqual({ kind: 'found', atMs: 1900, points: 117 })
    expect(selfResultOf(r, 'me')).toEqual({ kind: 'missed', text: 'Furuba' })
    expect(selfResultOf(round(1), 'me')).toEqual({ kind: 'silent' })
  })

  it('champs lisibles : type et numéro d’abord', () => {
    expect(
      describeFields({ artist: 'Asian Kung-Fu Generation', number: '4', type: 'Opening' })
    ).toBe('Opening 4 · Asian Kung-Fu Generation')
    expect(describeFields(undefined)).toBe('')
  })

  it('moments : éclair, personne n’a trouvé, remontée (trois au plus)', () => {
    const recap: GameRecap = {
      mode: 'speed',
      totalQuestions: 4,
      rounds: [
        round(0, { found: ['lea'], foundAt: { lea: 1900 }, scores: { lea: 110, hugo: 0, me: 0 } }),
        round(1, { found: [], scores: { lea: 110, hugo: 0, me: 0 } }),
        round(2, {
          found: ['hugo'],
          foundAt: { hugo: 3000 },
          scores: { lea: 110, hugo: 115, me: 0 },
        }),
        round(3, {
          found: ['hugo'],
          foundAt: { hugo: 5000 },
          scores: { lea: 110, hugo: 205, me: 0 },
        }),
      ],
    }
    const moments = momentsOf(recap, players)
    expect(moments.map((m) => m.kind)).toEqual(['flash', 'nobody', 'comeback'])
    expect(moments[0].title.replace(/\s/g, ' ')).toBe('Éclair : Léa en 1,9 s')
    expect(moments[1].detail).toBe('Extrait 2, l’extrait 2')
    expect(moments[2].title).toBe('Remontée : Hugo, de 2e à 1er')
    expect(moments[2].detail).toBe('2 extraits trouvés d’affilée')
  })

  it('règle classique : pas d’éclair ; un sans-faute à la place', () => {
    const recap: GameRecap = {
      mode: 'classic',
      totalQuestions: 2,
      rounds: [
        round(0, { found: ['lea', 'me'], scores: { lea: 1, me: 1 } }),
        round(1, { found: ['lea'], scores: { lea: 2, me: 1 } }),
      ],
    }
    expect(momentsOf(recap, players).map((m) => m.title)).toEqual(['Sans faute : Léa'])
  })

  it('réécouter au départ joué : même calcul que la partie', () => {
    // Début minimal 5 s, média de 90 s (85 sans la fin), chrono 20 s : départ entre 5 et 65
    const r = round(0, { startTime: 5, duration: 90, timeLimit: 20, startFraction: 0.5 })
    expect(replayStartOf(r)).toBe(5 + Math.floor(0.5 * 61))
    // Durée inconnue : le début minimal
    expect(replayStartOf(round(0, { startTime: 12, startFraction: 0.5 }))).toBe(12)
  })

  it('autres réponses acceptées : une par ligne, sans doublon ni copie de la réponse', () => {
    expect(parseAliases('Furuba\n  furuba \n\nFruits Basket\nFurūba', 'Fruits Basket')).toEqual([
      'Furuba',
      'Furūba',
    ])
    expect(parseAliases(Array.from({ length: 12 }, (_, i) => `t${i}`).join('\n'))).toHaveLength(10)
  })
})
