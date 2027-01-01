import { rememberThemes } from '@/lib/game/knownThemes'
import { describe, expect, it } from 'vitest'
import {
  FIELD_DEFS,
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

  it('un thème ajouté a le genre de son groupe, un thème d’origine garde le sien', () => {
    const inGroup = (id: string, group: string) => fieldKindFor([{ id, name: id, group }])
    expect(inGroup('rap', '')).toBe('other')
    expect(inGroup('rap', 'musique')).toBe('song')
    expect(inGroup('musique-rap', 'animes')).toBe('anime')
    expect(inGroup('series-noires', 'ecrans')).toBe('series')
    expect(inGroup('animes-openings', 'musique')).toBe('anime')
    // Avec son seul identifiant, d'après les thèmes lus au serveur
    rememberThemes([{ id: 'rap', name: 'Rap', group: 'musique' }])
    expect(fieldKindFor(['rap'])).toBe('song')
    rememberThemes([])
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

  it('compose l’indice sans ce qui donne la réponse', () => {
    const fields = { studio: 'Wit Studio', year: '2013', artist: 'Linked Horizon' }
    expect(composeHint(fields, FIELD_DEFS.anime)).toBe('Wit Studio · 2013')
  })

  it('liste les champs à deviner avec leur libellé', () => {
    expect(guessFieldsOf({ guess: ['artist', 'song'] })).toEqual([
      { key: 'artist', label: 'Artiste' },
      { key: 'song', label: 'Chanson' },
    ])
    expect(fieldLabel('inconnu')).toBe('Inconnu')
    expect(fieldLabel('number')).toBe('Numéro')
  })
})
