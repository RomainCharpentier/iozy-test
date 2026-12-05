/**
 * Robustesse du multijoueur (audit du 2026-12-05) : double « Suivant », départ d'un joueur
 * pendant la devinette, deux onglets pour le même joueur. Vrai serveur, vrais clients.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, sleep, SPEED, QUESTIONS } from './socketTestKit.mjs'

const Q3 = [...QUESTIONS, { id: 'q3', category: 'pop', mediaUrl: 'https://youtu.be/ccccccccccc', answer: 'Trois', timeLimit: 10 }]

describe('Robustesse en ligne', () => {
  let server

  before(async () => { server = await startServer() })
  after(async () => { await server.close() })
  beforeEach(() => {
    for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
    server.roomRepository.rooms.clear()
  })

  async function playing(questions = QUESTIONS) {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    host.emit('game:start', { roomCode, questions, defaultTimeLimit: 10, rules: SPEED })
    await host.waitFor('game:start')
    for (const c of [host, paul]) c.emit('game:ready', { roomCode })
    const go = await host.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    return { host, paul, roomCode }
  }

  test('double clic sur « Suivant » : un seul extrait passe', async () => {
    const { host, paul, roomCode } = await playing(Q3)
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal')
    host.emit('game:next', { roomCode, questionIndex: 0 })
    host.emit('game:next', { roomCode, questionIndex: 0 })
    await sleep(300)
    assert.deepStrictEqual(paul.received('game:next').map(d => d.questionIndex), [1])
  })

  test('le dernier joueur qui cherchait part : révélation tout de suite', async () => {
    const { host, paul, roomCode } = await playing()
    host.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    host.emit('game:guess', { roomCode, text: 'Elton John', field: 'artist' })
    await sleep(100)
    const t0 = Date.now()
    paul.close()
    await host.waitFor('game:reveal', () => true, 3000)
    assert.ok(Date.now() - t0 < 3000)
  })

  test('deux onglets pour le même joueur : l’ancien est prévenu et sort du canal', async () => {
    const host = await server.connect()
    const tabA = await server.connect()
    const tabB = await server.connect()
    const roomCode = await createRoom(host)
    const { sessionToken } = await joinRoom(tabA, roomCode, 'Paul')
    tabB.emit('room:join', { roomCode, playerId: 'id-Paul', playerName: 'Paul', sessionToken })
    await tabB.waitFor('room:joined')
    const taken = await tabA.waitFor('room:taken-over')
    assert.strictEqual(taken.roomCode, roomCode)
    const before = tabA.received('room:state').length
    host.emit('room:settings', { roomCode, isPublic: true })
    await tabB.waitFor('room:state', s => s.settings.isPublic === true)
    await sleep(100)
    assert.strictEqual(tabA.received('room:state').length, before, 'l’ancien onglet ne reçoit plus rien')
  })
})
