import { test, describe } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import { libraryOf } from './library.js'

const q = (id, category, answer, fields = {}, extra = {}) => ({
  id, category, answer, fields, mediaUrl: `https://www.youtube.com/watch?v=${id.padEnd(11, '0')}`, ...extra,
})

describe('Bibliothèque', () => {
  const sounds = libraryOf({
    'animes-openings': [
      q('n2', 'animes-openings', ' Naruto ', { type: 'Opening', number: '2', song: 'Haruka Kanata', studio: 'Pierrot' }, {
        hint: 'Un ninja', aliases: ['ナルト'], startTime: 5, endTime: 40, duration: 90, loudness: -3, volume: 80, tags: ['Années 2000'],
      }),
    ],
    chansons: [q('d1', 'chansons', 'Shallow', { artist: 'Lady Gaga, Bradley Cooper', year: '2018' }), q('mort', 'chansons', 'Partie')],
    films: [{ id: 'x', category: 'films', answer: 'Sans vidéo', mediaUrl: 'https://example.com/x' }],
  }, new Set(['mort']))

  test('un son par extrait jouable, avec son thème, son époque et sa plage', () => {
    assert.deepStrictEqual(sounds, [
      {
        video: 'n2000000000', start: 5, end: 40, duration: 90, title: 'Naruto', categories: ['animes-openings'],
        tags: ['Années 2000'], song: 'Haruka Kanata', type: 'Opening', number: '2', loudness: -3, volume: 80,
      },
      { video: 'd1000000000', start: 0, title: 'Shallow', categories: ['chansons'], artist: 'Lady Gaga × Bradley Cooper', year: '2018' },
    ])
  })

  test('ni indice, ni réponse acceptée, ni identifiant d’extrait', () => {
    assert.doesNotMatch(JSON.stringify(sounds), /Un ninja|ナルト|"id"|hint|aliases/)
  })

  test('la banque livrée : dans une œuvre à plusieurs sons, chacun a son morceau', () => {
    const bank = JSON.parse(fs.readFileSync(new URL('../../data/questions.json', import.meta.url), 'utf8'))
    const works = Map.groupBy(
      libraryOf(bank, new Set()).filter(s => !/chansons|youtubeurs/.test(s.categories[0])),
      s => `${s.categories[0].split('-')[0]}|${s.title.toLowerCase()}`
    )
    const unnamed = [...works.values()].filter(list => list.length > 1 && list.some(s => !s.song))
    assert.deepStrictEqual(unnamed.map(list => list[0].title), [])
  })

  test('une banque vide donne une bibliothèque vide', () => assert.deepStrictEqual(libraryOf({}, new Set()), []))
})
