import {
  blanksOf,
  draftError,
  draftOf,
  emptyDraft,
  epochOfYear,
  fillEmpty,
  gapsOf,
  pickSuggestion,
  questionOf,
  rangeLabel,
  withTheme,
  withVideo,
  withVideoYear,
} from '@/components/editor/extractDraft'
import type { CategoryInfo, Question } from '@/types'

const INFOS: CategoryInfo[] = [
  'chansons',
  'films',
  'disney',
  'films-animes',
  'animes-openings',
  'animes-endings',
].map((id) => ({
  id,
  name: id,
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
  it('le thème donne le type de morceau', () => {
    const opening = q({ category: 'animes-openings', fields: { type: 'Opening', number: '2' } })
    const moved = (category: string) =>
      questionOf({ ...draftOf(opening), categories: [category] }, INFOS, opening).fields
    expect(moved('animes-openings')).toEqual({ type: 'Opening', number: '2' })
    expect(moved('animes-endings')).toEqual({ type: 'Ending', number: '2' })
    expect(moved('animes')).toEqual({ type: 'OST' })
    expect(moved('chansons')).toBeUndefined()
  })

  it('l’IA remplit tout ce qui est vide, thème et style compris ; pas de numéro pour une OST', () => {
    const fill = (category: string, kind: 'anime' | 'song') => {
      const fields = { song: 'S', artist: 'A', year: '2003', number: '2', director: 'D' }
      const found = { answer: 'X', fields, category, style: 'Rock', source: 'IA' }
      return fillEmpty(withTheme(emptyDraft(), found), found, kind)
    }
    const named = { song: 'S', artist: 'A', year: '2003' }
    expect(fill('animes-openings', 'anime').fields).toEqual({ ...named, number: '2' })
    expect(fill('animes', 'anime').fields).toEqual(named)
    expect(fill('chansons', 'song')).toMatchObject({
      categories: ['chansons'],
      fields: { artist: 'A', year: '2003' },
      tags: ['Années 2000', 'Rock'],
    })
  })

  it('changer de thème, ou un thème de groupe, ne perd ni l’artiste ni le morceau', () => {
    const fields = { song: 'Haruka Kanata', artist: 'AKG', season: '1' }
    const extract = q({ category: 'inserts', fields: { ...fields, number: '2' } })
    const infos = ['', 'musique'].map((group) => [{ id: 'inserts', name: 'Inserts', group }])
    for (const info of infos) {
      expect(questionOf(draftOf(extract), info, extract).fields).toEqual(fields)
    }
  })

  it('à compléter : indice, année ou époque, artiste et morceau selon le thème', () => {
    const gaps = (patch: Partial<Question>) => gapsOf(q(patch), INFOS)
    const year = { year: '1994' }
    expect(gaps({ fields: year })).toEqual([])
    expect(gaps({ fields: year, hint: ' ' })).toEqual(['hint'])
    // L'époque ne suffit pas à un thème daté
    expect(gaps({})).toEqual(['year'])
    expect(gaps({ category: 'chansons', fields: year })).toEqual(['artist'])
    expect(gaps({ category: 'chansons', fields: { ...year, artist: 'A' } })).toEqual([])
    expect(gaps({ category: 'disney', fields: year })).toEqual(['song'])
    expect(gaps({ category: 'animes-openings', fields: { ...year, song: 'S' } })).toEqual([
      'artist',
    ])
  })

  it('ce qui empêche d’ajouter : réponse, thème, artiste d’une chanson', () => {
    expect(blanksOf(emptyDraft(), INFOS)).toEqual(['answer', 'theme'])
    const song = { ...emptyDraft(), answer: 'Halo', categories: ['chansons'] }
    expect(blanksOf(song, INFOS)).toEqual(['artist'])
    expect(blanksOf({ ...song, categories: ['films'] }, INFOS)).toEqual([])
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
    expect(filled).toMatchObject({ answer: 'Hello', hint: 'À moi', aliases: ['Helo'] })
    expect(filled.fields.artist).toBe('Adele')
    expect(filled.tags).toEqual(['Années 2010'])
    // L'époque déjà choisie l'emporte sur une année qui la contredit
    const dated = fillEmpty({ ...draft, tags: ['Années 90'] }, suggestion, 'song')
    expect(dated.tags).toEqual(['Années 90'])
    expect(dated.fields.year).toBeUndefined()
    // Une autre œuvre que la réponse déjà là : rien
    expect(fillEmpty(draft, { ...suggestion, answer: 'Skyfall' }, 'song')).toBe(draft)
  })

  it('l’année donne l’époque à l’enregistrement', () => {
    const question = q({ tags: ['Années 90', 'Rock'] })
    const draft = draftOf(question)
    const saved = questionOf({ ...draft, fields: { year: '1987' } }, INFOS, question)
    expect(saved.tags).toEqual(['Années 80', 'Rock'])
    // Sans année lisible, l'époque cochée reste
    expect(questionOf({ ...draft, fields: { year: '198' } }, INFOS, question).tags).toEqual(
      question.tags
    )
  })

  it('un champ « à deviner » d’avant est retiré à l’enregistrement', () => {
    const question = q({ category: 'chansons', fields: { artist: 'A' }, guess: ['artist'] })
    expect(questionOf(draftOf(question), INFOS, question)).not.toHaveProperty('guess')
  })

  it('choisir une autre proposition ne garde rien de la première', () => {
    const wrong = { answer: 'Hello', fields: { artist: 'Adele', year: '2015' }, aliases: ['Helo'] }
    const right = { answer: 'Halo', hint: 'Beyoncé', fields: { artist: 'Beyoncé', year: '2008' } }
    const first = fillEmpty(
      { ...emptyDraft(), categories: ['chansons'] },
      { ...wrong, source: 'Deezer' },
      'song'
    )
    const picked = pickSuggestion(first, { ...right, source: 'Deezer' }, 'song')
    expect(picked).toMatchObject({ answer: 'Halo', aliases: [], hint: 'Beyoncé' })
    expect(picked.fields).toEqual({ artist: 'Beyoncé', year: '2008' })
  })

  it('une autre vidéo garde la fiche, pas ce qui tenait à l’ancienne', () => {
    const base = q({
      startTime: 30,
      endTime: 60,
      duration: 200,
      loudness: 3,
      volume: 40,
      still: true,
    })
    const swap = (url: string) =>
      questionOf({ ...draftOf(base), ...withVideo(url, base, draftOf(base)) }, INFOS, base)
    const saved = swap('https://youtu.be/ZZZZZZZZZZZ?t=12')
    expect(saved).toMatchObject({
      id: 'a',
      mediaUrl: 'https://www.youtube.com/watch?v=ZZZZZZZZZZZ',
      answer: 'Titre',
      hint: 'Indice',
      startTime: 12,
    })
    for (const key of ['endTime', 'duration', 'loudness', 'volume', 'still']) {
      expect(saved).not.toHaveProperty(key)
    }
    // Le même identifiant sous une autre forme : rien ne change
    expect(swap('https://www.youtube.com/watch?v=abcdefghijk&list=X')).toEqual(swap(base.mediaUrl))
    expect(swap(base.mediaUrl)).toMatchObject({ mediaUrl: base.mediaUrl, volume: 40, endTime: 60 })
  })

  it('l’année du clip : une chanson sans année, et jamais contre l’époque cochée', () => {
    const draft = { ...emptyDraft(), answer: 'Halo', videoYear: '2009' }
    const year = (d: typeof draft, kind: 'song' | 'film' = 'song') =>
      withVideoYear(d, kind).fields.year
    expect(year(draft)).toBe('2009')
    expect(year(draft, 'film')).toBeUndefined()
    expect(year({ ...draft, fields: { year: '1975' } })).toBe('1975')
    expect(year({ ...draft, tags: ['Avant 1980'] })).toBeUndefined()
    expect(year({ ...draft, tags: ['Années 2000'] })).toBe('2009')
    // Le thème change : elle repart
    const filled = withVideoYear(draft, 'song')
    expect(withVideoYear(filled, 'film').fields).toEqual({})
    // Une proposition fiable la remplace, pas une année tapée
    const known = { answer: 'Halo', fields: { year: '2008' }, source: 'Deezer' }
    const song = { ...filled, categories: ['chansons'] }
    expect(fillEmpty(song, known, 'song').fields.year).toBe('2008')
    expect(fillEmpty({ ...song, fields: { year: '2007' } }, known, 'song').fields.year).toBe('2007')
    // Un autre lien l'emporte avec l'ancien
    expect(withVideo('https://youtu.be/ZZZZZZZZZZZ', q({}), filled).fields).toEqual({})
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
