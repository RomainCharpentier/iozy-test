import { describe, expect, it } from 'vitest'
import {
  FIELD_DEFS,
  buildQuestionFields,
  cleanFields,
  composeHint,
  fieldKindFor,
  fieldLabel,
  formatSongType,
  guessFieldsOf,
} from '@/lib/questionFields'

describe('questionFields', () => {
  it('reconnaît le genre par identifiant ou par nom', () => {
    expect(fieldKindFor(['chansons'])).toBe('song')
    expect(fieldKindFor([{ id: 'x1', name: 'Générique d’animé' }])).toBe('anime')
    expect(fieldKindFor(['jeux'])).toBe('game')
    expect(fieldKindFor([{ id: 'films-animes', name: 'Films animés' }])).toBe('film')
    expect(fieldKindFor([{ id: 'youtubeurs', name: 'YouTubeurs' }])).toBe('song')
    expect(fieldKindFor(['divers'])).toBe('other')
    expect(fieldKindFor(['animes', 'chansons'])).toBe('anime')
  })

  it('nettoie les valeurs vides et limite aux clés permises', () => {
    expect(cleanFields({ artist: ' A ', year: '', x: 'y' }, ['artist', 'year'])).toEqual({
      artist: 'A',
    })
  })

  it('formate le type de morceau', () => {
    expect(formatSongType({ type: 'Opening', number: '1' })).toBe('Opening 1')
    expect(formatSongType({ type: 'OST' })).toBe('OST')
    expect(formatSongType({ artist: 'A' })).toBeNull()
  })

  it('compose l’indice sans les champs à deviner', () => {
    const fields = { studio: 'Wit Studio', year: '2013', artist: 'Linked Horizon' }
    expect(composeHint(fields, ['artist'], FIELD_DEFS.anime)).toBe('Wit Studio · 2013')
  })

  it('construit les champs à enregistrer, sans guess hors fields ni type à deviner', () => {
    expect(
      buildQuestionFields('song', { artist: 'Luis Fonsi', year: '' }, ['artist', 'year'])
    ).toEqual({
      fields: { artist: 'Luis Fonsi' },
      guess: ['artist'],
    })
    expect(buildQuestionFields('song', {}, ['artist'])).toEqual({})
    expect(
      buildQuestionFields('anime', { type: 'Opening', number: '1' }, ['type']).guess
    ).toBeUndefined()
  })

  it('liste les champs à deviner avec leur libellé', () => {
    expect(guessFieldsOf({ guess: ['artist', 'song'] })).toEqual([
      { key: 'artist', label: 'Artiste' },
      { key: 'song', label: 'Chanson' },
    ])
    expect(fieldLabel('inconnu')).toBe('Inconnu')
  })
})
