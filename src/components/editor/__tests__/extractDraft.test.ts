import {
  draftError,
  draftOf,
  emptyDraft,
  epochOfYear,
  fillEmpty,
  isIncomplete,
  questionOf,
  rangeLabel,
} from '@/components/editor/extractDraft'
import type { CategoryInfo, Question } from '@/types'

const INFOS: CategoryInfo[] = ['chansons', 'films', 'disney', 'films-animes', 'animes-openings'].map((id) => ({
  id,
  name: id,
  emoji: '',
}))
const q = (patch: Partial<Question>): Question => ({
  id: 'a',
  type: 'video',
  mediaUrl: 'https://youtu.be/abcdefghijk',
  category: 'films',
  answer: 'Titre',
  hint: 'Indice',
  tags: ['Années 90'],
  ...patch,
})

describe('extractDraft', () => {
  it('à compléter : indice, époque, et artiste ou morceau selon le thème', () => {
    expect(isIncomplete(q({}), INFOS)).toBe(false)
    expect(isIncomplete(q({ hint: ' ' }), INFOS)).toBe(true)
    expect(isIncomplete(q({ tags: ['Rock'] }), INFOS)).toBe(true)
    expect(isIncomplete(q({ category: 'chansons' }), INFOS)).toBe(true)
    expect(isIncomplete(q({ category: 'chansons', fields: { artist: 'A' } }), INFOS)).toBe(false)
    expect(isIncomplete(q({ category: 'disney' }), INFOS)).toBe(true)
    const opening = { category: 'animes-openings', fields: { song: 'S' } }
    expect(isIncomplete(q(opening), INFOS)).toBe(true)
  })

  it('l’époque d’une année', () => {
    expect(epochOfYear('1964')).toBe('Avant 1980')
    expect(epochOfYear('1987')).toBe('Années 80')
    expect(epochOfYear('2003')).toBe('Années 2000')
    expect(epochOfYear('2031')).toBeUndefined()
    expect(epochOfYear('vers 1990')).toBeUndefined()
  })

  it.each(['disney', 'films-animes'])('ouvrir puis enregistrer ne perd rien (%s)', (category) => {
    const question = q({
      category,
      aliases: ['Autre'],
      fields: { song: 'Libérée' },
      guess: ['song'],
      startTime: 12,
      endTime: 42,
      duration: 200,
      still: true,
      loudness: -9,
      volume: 40,
      updatedAt: '2026-12-01',
    } as Partial<Question>)
    expect(questionOf(draftOf(question), INFOS, question)).toEqual(question)
  })

  it('revenir au volume détecté retire le réglage', () => {
    const question = q({ loudness: -9, volume: 40 })
    const saved = questionOf({ ...draftOf(question), volume: undefined }, INFOS, question)
    expect(saved).not.toHaveProperty('volume')
    expect(saved.loudness).toBe(-9)
  })

  it('une proposition ne remplit que les champs vides', () => {
    const draft = { ...emptyDraft(), categories: ['chansons'], answer: 'Hello', hint: 'À moi' }
    const suggestion = {
      answer: 'hello',
      hint: 'Autre',
      aliases: ['Helo'],
      fields: { artist: 'Adele', year: '2015' },
      source: 'IA',
    }
    const filled = fillEmpty(draft, suggestion, 'song')
    expect(filled).toMatchObject({ answer: 'Hello', hint: 'À moi', aliases: ['Helo'], guess: [] })
    expect(filled.fields.artist).toBe('Adele')
    expect(filled.tags).toEqual(['Années 2010'])
    expect(fillEmpty(draft, suggestion, 'song', true).guess).toEqual(['artist'])
    // Une autre œuvre que la réponse déjà là : rien
    expect(fillEmpty(draft, { ...suggestion, answer: 'Skyfall' }, 'song')).toBe(draft)
  })

  it('contrôle et nomme la plage', () => {
    const draft = { ...emptyDraft('0:12'), categories: ['films'], answer: 'X' }
    expect(rangeLabel(draft)).toBe('0:12 à la fin')
    expect(rangeLabel({ ...draft, endText: '0:42' })).toBe('0:12 à 0:42')
    expect(draftError(draft)).toBeNull()
    expect(draftError({ ...draft, endText: '0:05' })).toMatch(/Fin/)
    expect(draftError({ ...draft, answer: ' ' })).toMatch(/réponse/)
    expect(draftError({ ...draft, categories: [] })).toMatch(/thème/)
  })
})
