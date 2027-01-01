/**
 * Phase 6, N-03 : l'écran de salon jumelé par un code de 4 chiffres. Vrai serveur,
 * vrais clients socket.io.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { getRoomState } from '../domain/room.js'
import { startServer, createRoom, joinRoom, pairScreen, startGame, sleep } from './socketTestKit.mjs'

describe('Écran de salon (N-03)', () => {
  let server

  before(async () => { server = await startServer() })
  after(async () => { await server.close() })
  beforeEach(() => {
    for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
    server.roomRepository.rooms.clear()
    server.screenRepository.clear()
  })

  test('screen:hello : un code de 4 chiffres valable 10 minutes, remplacé par un nouveau hello', async () => {
    const screen = await server.connect()
    const before = Date.now()
    screen.emit('screen:hello', {})
    const first = await screen.waitFor('screen:code')
    assert.match(first.code, /^\d{4}$/)
    assert.ok(Math.abs(first.expiresAt - (before + 10 * 60 * 1000)) < 2000)

    screen.emit('screen:hello', {})
    const second = await screen.waitFor('screen:code')
    assert.strictEqual(server.screenRepository.bySocket.size, 1, 'un seul code par écran')
    if (second.code !== first.code) {
      assert.ok(!server.screenRepository.codes.has(first.code), 'l’ancien code est oublié')
    }
  })

  test('jumelage : refusé au non-hôte, au mauvais code, au code expiré', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const screen = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')

    screen.emit('screen:hello', {})
    const { code } = await screen.waitFor('screen:code')

    paul.emit('screen:pair', { roomCode, code })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')

    const wrong = code === '0000' ? '0001' : '0000'
    host.emit('screen:pair', { roomCode, code: wrong })
    const invalid = await host.waitFor('error')
    assert.strictEqual(invalid.code, 'SCREEN_CODE_INVALID')
    assert.strictEqual(invalid.message, 'Code inconnu ou expiré : regarde celui affiché sur l’écran.')

    // Expiration simulée : l'horloge du dépôt avance de 11 minutes
    server.screenRepository.now = () => Date.now() + 11 * 60 * 1000
    host.emit('screen:pair', { roomCode, code })
    assert.strictEqual((await host.waitFor('error')).code, 'SCREEN_CODE_INVALID')
    assert.strictEqual(screen.received('screen:paired').length, 0)

    host.emit('screen:pair', { roomCode, code: 'abcd' })
    assert.strictEqual((await host.waitFor('error')).code, 'INVALID_PAYLOAD')
  })

  test('codes essayés au hasard : vingt ratés, puis même le bon attend', async () => {
    const host = await server.connect()
    const screen = await server.connect()
    const roomCode = await createRoom(host)
    screen.emit('screen:hello', {})
    const { code } = await screen.waitFor('screen:code')
    const wrong = code === '0000' ? '0001' : '0000'
    for (let i = 0; i < 20; i++) {
      host.emit('screen:pair', { roomCode, code: wrong })
      await host.waitFor('error')
    }
    host.emit('screen:pair', { roomCode, code })
    assert.match((await host.waitFor('error')).message, /Trop d’essais/)
    assert.strictEqual(screen.received('screen:paired').length, 0)
  })

  test('jumelage réussi : l’écran reçoit l’état, l’hôte la confirmation, le salon voit screen sans secret', async () => {
    const host = await server.connect()
    const screen = await server.connect()
    const roomCode = await createRoom(host)

    const paired = await pairScreen(host, screen, roomCode)
    assert.strictEqual(paired.roomCode, roomCode)
    assert.ok(typeof paired.screenToken === 'string' && paired.screenToken.length >= 16)
    assert.deepStrictEqual(paired.state.screen, { connected: true })
    assert.strictEqual(paired.state.players.length, 1, 'l’écran n’est pas un joueur')

    const state = await host.waitFor('room:state', s => s.screen?.connected === true)
    assert.deepStrictEqual(state.screen, { connected: true })
    const serialized = JSON.stringify(host.log)
    assert.ok(!serialized.includes(paired.screenToken), 'le jeton ne sort jamais vers l’hôte')
    assert.ok(!serialized.includes(screen.socket.id), 'ni le socket de l’écran')

    // Le code est consommé : il ne resert pas
    assert.strictEqual(server.screenRepository.codes.size, 0)

    // L'écran reçoit ce qui est diffusé au salon
    host.emit('room:settings', { roomCode, questionCount: 7 })
    await screen.waitFor('room:state', s => s.settings.questionCount === 7)
  })

  test('classique : toute la salle sait qui a répondu, jamais quoi', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const tv = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await pairScreen(host, tv, roomCode)
    await startGame(host, roomCode, { mode: 'classic' })
    await tv.waitFor('game:start')
    for (const client of [host, paul, tv]) client.emit('game:ready', { roomCode })
    await tv.waitFor('game:go')

    paul.emit('game:answer', { roomCode, answer: 'Le Roi Lion' })
    const own = await paul.waitFor('game:answer-stored')
    const stored = { playerId: own.playerId, answered: true }
    assert.deepStrictEqual(await tv.waitFor('game:answer-stored'), stored)
    assert.deepStrictEqual(await host.waitFor('game:answer-stored'), stored)
    // Une seule fois chacun
    await sleep(50)
    assert.strictEqual(paul.received('game:answer-stored').length, 1)
    assert.strictEqual(tv.received('game:answer-stored').length, 1)

    // Réponse effacée : il n'a plus répondu, pour la salle comme pour qui recharge
    paul.emit('game:answer', { roomCode, answer: '' })
    await sleep(100)
    assert.strictEqual(host.received('game:answer-stored').at(-1).answered, false)
    const room = server.roomRepository.get(roomCode)
    assert.deepStrictEqual(getRoomState(room).game.answeredPlayers, [])
  })

  test('un second écran remplace le premier, qui reçoit screen:released', async () => {
    const host = await server.connect()
    const tv1 = await server.connect()
    const tv2 = await server.connect()
    const roomCode = await createRoom(host)
    await pairScreen(host, tv1, roomCode)
    await pairScreen(host, tv2, roomCode)

    assert.deepStrictEqual(await tv1.waitFor('screen:released'), { roomCode, reason: 'unpaired' })
    host.emit('room:settings', { roomCode, questionCount: 5 })
    await tv2.waitFor('room:state', s => s.settings.questionCount === 5)
    await sleep(50)
    assert.ok(!tv1.received('room:state').some(s => s.settings.questionCount === 5), 'l’ancien écran a quitté le canal')
  })

  test('screen:rejoin : le jeton refait l’écran, un mauvais jeton est refusé', async () => {
    const host = await server.connect()
    const tv = await server.connect()
    const roomCode = await createRoom(host)
    const { screenToken } = await pairScreen(host, tv, roomCode)

    tv.close()
    await host.waitFor('room:state', s => s.screen?.connected === false)

    const intruder = await server.connect()
    intruder.emit('screen:rejoin', { roomCode, screenToken: 'pas-le-bon' })
    assert.strictEqual((await intruder.waitFor('error')).code, 'SCREEN_TOKEN_INVALID')

    const tvAgain = await server.connect()
    tvAgain.emit('screen:rejoin', { roomCode, screenToken })
    const paired = await tvAgain.waitFor('screen:paired')
    assert.strictEqual(paired.screenToken, screenToken)
    assert.deepStrictEqual(paired.state.screen, { connected: true })
    await host.waitFor('room:state', s => s.screen?.connected === true)
  })

  test('screen:unpair (hôte seul) : l’écran est relâché, screen = null', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const tv = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await pairScreen(host, tv, roomCode)

    paul.emit('screen:unpair', { roomCode })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')

    host.emit('screen:unpair', { roomCode })
    assert.deepStrictEqual(await tv.waitFor('screen:released'), { roomCode, reason: 'unpaired' })
    await sleep(50)
    assert.strictEqual(host.received('room:state').at(-1).screen, null)
    assert.strictEqual(server.roomRepository.get(roomCode).screen, null)
  })

  test('le salon se vide : la télé est prévenue (room-closed) et sort du canal', async () => {
    const host = await server.connect()
    const tv = await server.connect()
    const roomCode = await createRoom(host)
    await pairScreen(host, tv, roomCode)

    host.emit('room:leave', { roomCode })
    assert.deepStrictEqual(await tv.waitFor('screen:released'), { roomCode, reason: 'room-closed' })
    await sleep(50)
    assert.strictEqual(server.roomRepository.get(roomCode), undefined, 'le salon est supprimé')
  })

  test('l’écran n’est pas un joueur : ni réponse, ni essai, ni vote', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const tv = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await pairScreen(host, tv, roomCode)
    await startGame(host, roomCode)
    await tv.waitFor('game:start')

    for (const client of [host, paul, tv]) client.emit('game:ready', { roomCode })
    await tv.waitFor('game:go')
    await sleep(1100)

    tv.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    tv.emit('game:answer', { roomCode, answer: 'Le Roi Lion' })
    tv.emit('game:skip-vote', { roomCode })
    await sleep(150)
    assert.strictEqual(tv.received('game:guess-result').length, 0)
    assert.strictEqual(tv.received('game:answer-stored').length, 0)
    assert.strictEqual(host.received('game:skip-vote-updated').length, 0)
    const room = server.roomRepository.get(roomCode)
    assert.strictEqual(room.players.length, 2)
    assert.strictEqual(room.game.skipVotes.size, 0)
    assert.deepStrictEqual(Object.keys(room.game.guesses || {}), [])
  })

  test('départ synchronisé : la salle attend aussi le game:ready de l’écran', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const tv = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await pairScreen(host, tv, roomCode)
    await startGame(host, roomCode)
    await tv.waitFor('game:start')

    host.emit('game:ready', { roomCode })
    paul.emit('game:ready', { roomCode })
    await sleep(300)
    assert.strictEqual(host.received('game:go').length, 0, 'pas de départ sans l’écran')
    const loading = host.received('room:state').at(-1)
    assert.strictEqual(loading.game.step, 'loading')

    tv.emit('game:ready', { roomCode })
    const go = await host.waitFor('game:go')
    assert.ok(go.goAt > Date.now() - 100)
    await tv.waitFor('game:go')
  })

  test('écran jumelé en pleine partie : il reçoit game:start puis game:sync', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await startGame(host, roomCode)
    host.emit('game:ready', { roomCode })
    paul.emit('game:ready', { roomCode })
    await host.waitFor('game:go')
    await sleep(1100)

    const tv = await server.connect()
    const paired = await pairScreen(host, tv, roomCode)
    assert.strictEqual(paired.state.phase, 'playing')
    const start = await tv.waitFor('game:start')
    assert.strictEqual(start.questionIndex, 0)
    assert.strictEqual(start.currentQuestion.answer, undefined, 'pas de réponse pour l’écran')
    const sync = await tv.waitFor('game:sync')
    assert.ok(sync.timeRemainingMs > 0 && sync.timeRemainingMs <= 10000)
  })
})
