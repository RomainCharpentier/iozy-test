import { test, describe } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import { libraryOf } from './library.js'

const q = (id, category, answer, fields = {}, extra = {}) => ({
  id, category, answer, fields, mediaUrl: `https://www.youtube.com/watch?v=${id.padEnd(11, '0')}`, ...extra,
})

describe('Bibliothèque', () => {
  const works = libraryOf({
    'animes-openings': [
      q('n10', 'animes-openings', 'Naruto', { type: 'Opening', number: '10' }),
      q('n2', 'animes-openings', 'Naruto', { type: 'Opening', number: '2', song: 'Haruka Kanata' }, { hint: 'Un ninja', aliases: ['ナルト'], startTime: 5, endTime: 40 }),
    ],
    'animes-endings': [q('n0', 'animes-openings', 'Naruto', { type: 'Opening' }), q('n1', 'animes-endings', 'NARUTO', { type: 'Ending', number: '1' })],
    chansons: [
      q('h1', 'chansons', 'Hello', { artist: 'Adele', year: '2015' }),
      q('h2', 'chansons', 'Hello', { artist: 'Lionel Richie' }),
      q('mort', 'chansons', 'Partie', { artist: 'X' }),
    ],
    films: [q('f1', 'films', 'Hello', { year: '1999' })],
  }, new Set(['mort']))

  test('une œuvre par titre et par genre ; une chanson par artiste ; pas de lien mort', () => {
    assert.deepStrictEqual(works.map(w => [w.title, w.artist, w.year, w.sounds.length]), [
      ['Naruto', undefined, undefined, 4],
      ['Hello', 'Adele', '2015', 1],
      ['Hello', undefined, '1999', 1],
      ['Hello', 'Lionel Richie', undefined, 1],
    ])
    assert.deepStrictEqual(works[0].categories, ['animes-openings', 'animes-endings'])
  })

  test('les openings dans l’ordre des numéros, puis les endings', () => {
    assert.deepStrictEqual(works[0].sounds.map(s => `${s.type} ${s.number}`), ['Opening 2', 'Opening 10', 'Opening undefined', 'Ending 1'])
    assert.deepStrictEqual(works[0].sounds[0], { video: 'n2000000000', start: 5, end: 40, song: 'Haruka Kanata', type: 'Opening', number: '2' })
  })

  test('ni indice, ni réponse acceptée, ni identifiant d’extrait', () => {
    assert.doesNotMatch(JSON.stringify(works), /Un ninja|ナルト|"id":"n2"|hint|aliases/)
  })

  test('la banque livrée : dans une œuvre à plusieurs sons, chacun a son morceau', () => {
    const bank = JSON.parse(fs.readFileSync(new URL('../../data/questions.json', import.meta.url), 'utf8'))
    const unnamed = libraryOf(bank, new Set()).filter(w => w.sounds.length > 1 && w.sounds.some(s => !s.song))
    assert.deepStrictEqual(unnamed.map(w => w.title), [])
  })

  test('une banque vide donne une bibliothèque vide', () => assert.deepStrictEqual(libraryOf({}, new Set()), []))
})
