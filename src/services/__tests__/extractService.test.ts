import { beforeEach, describe, expect, it, vi } from 'vitest'

const { batch } = vi.hoisted(() => ({ batch: vi.fn() }))
vi.mock('@/api', () => ({ suggestApi: { batch }, linksApi: {}, trashApi: {} }))

import { proposeAnswers } from '@/services/extractService'

const ai = { answer: 'Naruto Shippuden', source: 'IA' }
const reference = { answer: "Liz & l'oiseau bleu", source: 'AniList' }

describe('proposeAnswers', () => {
  beforeEach(() => batch.mockReset())

  it('l’IA passe avant les référentiels, qui servent quand elle n’a rien donné', async () => {
    batch.mockResolvedValue({
      results: [
        { suggestions: [ai, reference] },
        { suggestions: [reference] },
        { suggestions: [] },
      ],
    })
    expect(await proposeAnswers(['Blue Bird', 'Liz', '?'], ['animes-openings'])).toEqual([
      ai,
      reference,
      null,
    ])
  })

  it('un appel perdu n’emporte pas les réponses des autres', async () => {
    batch
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockResolvedValueOnce({ results: [{ suggestions: [ai] }] })
    const titles = Array.from({ length: 11 }, (_, i) => `Vidéo ${i}`)
    const proposals = await proposeAnswers(titles, ['animes-openings'])
    expect(proposals).toEqual([...Array(10).fill(null), ai])
  })
})
