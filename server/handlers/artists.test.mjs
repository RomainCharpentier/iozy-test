/** Jeu « Artistes » : la partie ne garde que les chansons, et l'artiste rapporte son point. */
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert'
import os from 'node:os'
import path from 'node:path'
import { startServer, createRoom, ARTISTS, QUESTIONS, sleep } from './socketTestKit.mjs'

const FILM = { id: 'f', category: 'films', mediaUrl: 'https://youtu.be/ddddddddddd', answer: 'Titanic', fields: { artist: 'Céline Dion' } }

describe('Jeu « Artistes »', () => {
  let server
  before(async () => {
    // Jamais le vrai data/ (un fichier de test = un processus)
    process.env.EVENINGS_FILE = path.join(os.tmpdir(), `iozytest-artists-${process.pid}-evenings.json`)
    process.env.EXTRACT_STATS_FILE = path.join(os.tmpdir(), `iozytest-artists-${process.pid}-stats.json`)
    server = await startServer()
  })
  after(() => server.close())

  test('que des chansons ; titre et artiste valent un point chacun', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('game:start', { roomCode, questions: [FILM, ...QUESTIONS], defaultTimeLimit: 10, rules: ARTISTS })
    const started = await host.waitFor('game:start')
    assert.deepStrictEqual(started.questions.map(q => q.guess), [['artist'], ['artist']])
    assert.ok(started.questions.every(q => q.category === 'musique'))
    assert.ok(!JSON.stringify(started).includes('Elton John'))

    host.emit('game:ready', { roomCode })
    const go = await host.waitFor('game:go', () => true, 5000)
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    host.emit('game:answer', { roomCode, answer: 'Le Roi Lion', fields: { artist: 'elton john' } })
    await host.waitFor('game:answer-stored')
    host.emit('game:reveal-now', { roomCode })
    const result = await host.waitFor('game:answers-validated')
    assert.strictEqual(result.players[0].score, 2)
  })

  test('aucune chanson : la partie ne part pas', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('game:start', { roomCode, questions: [FILM], rules: ARTISTS })
    assert.strictEqual((await host.waitFor('error')).code, 'NO_QUESTIONS')
  })
})
