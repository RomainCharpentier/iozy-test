/**
 * Réglages du salon : places (l'hôte compris), arrivées en pleine partie, nombre d'essais
 * de la règle « rapidité ».
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, startGame, sleep, SPEED } from './socketTestKit.mjs'
import { normalizeRules, attemptsOf } from '../domain/round.js'
import { maxPlayersOf, isRoomFull } from '../domain/room.js'

let server

before(async () => {
  server = await startServer()
})

after(async () => {
  await server.close()
})

beforeEach(() => {
  for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
  server.roomRepository.rooms.clear()
})

describe('Places du salon', () => {
  test('sans limite par défaut, 12 en public, le choix de l’hôte sinon', () => {
    assert.strictEqual(maxPlayersOf({ players: [], isPublic: false, maxPlayers: null }), null)
    assert.strictEqual(maxPlayersOf({ players: [], isPublic: true, maxPlayers: null }), 12)
    assert.strictEqual(maxPlayersOf({ players: [], isPublic: true, maxPlayers: 4 }), 4)
    assert.strictEqual(maxPlayersOf({ players: [], isPublic: false, maxPlayers: 7 }), null)
    assert.strictEqual(isRoomFull({ players: [{}, {}], maxPlayers: 2 }), true)
  })

  test('un salon plein refuse un nouveau joueur, mais celui déjà là revient', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('room:settings', { roomCode, maxPlayers: 2 })
    const state = await host.waitFor('room:state', s => s.settings.maxPlayers === 2)
    assert.strictEqual(state.settings.chosenMaxPlayers, 2)

    const paul = await server.connect()
    const { sessionToken } = await joinRoom(paul, roomCode, 'Paul')
    const lea = await server.connect()
    lea.emit('room:join', { roomCode, playerId: 'id-Lea', playerName: 'Lea' })
    await sleep(150)
    assert.strictEqual(lea.errors().at(-1)?.code, 'ROOM_FULL')

    // Paul revient d'un autre onglet : sa place l'attend
    const paul2 = await server.connect()
    paul2.emit('room:join', { roomCode, playerId: 'id-Paul', playerName: 'Paul', sessionToken })
    await paul2.waitFor('room:joined')
  })

  test('une valeur de places hors liste est refusée', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('room:settings', { roomCode, maxPlayers: 7 })
    await sleep(100)
    assert.strictEqual(host.errors().at(-1)?.code, 'INVALID_PAYLOAD')
    assert.strictEqual(server.roomRepository.get(roomCode).maxPlayers, null)
  })
})

describe('Arrivées en pleine partie', () => {
  test('fermées : un nouveau joueur est refusé pendant la partie, pas dans le salon', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('room:settings', { roomCode, lateJoin: false })
    await host.waitFor('room:state', s => s.settings.lateJoin === false)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')
    await startGame(host, roomCode)

    const lea = await server.connect()
    lea.emit('room:join', { roomCode, playerId: 'id-Lea', playerName: 'Lea' })
    await sleep(150)
    assert.strictEqual(lea.errors().at(-1)?.code, 'LATE_JOIN_CLOSED')
  })

  test('se rouvrent en pleine partie', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('room:settings', { roomCode, lateJoin: false })
    await host.waitFor('room:state', s => s.settings.lateJoin === false)
    await startGame(host, roomCode)
    host.emit('room:settings', { roomCode, lateJoin: true })
    await host.waitFor('room:state', s => s.settings.lateJoin === true)
    const lea = await server.connect()
    await joinRoom(lea, roomCode, 'Lea')
  })
})

describe('Nombre d’essais', () => {
  test('1, 3 ou 5 ; 3 sinon', () => {
    assert.strictEqual(normalizeRules({ mode: 'speed', attempts: 5 }).attempts, 5)
    assert.strictEqual(normalizeRules({ mode: 'speed', attempts: 4 }).attempts, 3)
    assert.strictEqual(attemptsOf({ rules: { mode: 'speed' } }), 3)
    assert.strictEqual(attemptsOf({ rules: { mode: 'speed', attempts: 1 } }), 1)
  })

  test('un seul essai : le second est refusé', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')
    await startGame(host, roomCode, { ...SPEED, attempts: 1 })
    for (const c of [host, paul]) c.emit('game:ready', { roomCode })
    const go = await paul.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    paul.emit('game:guess', { roomCode, text: 'Faux' })
    const first = await paul.waitFor('game:guess-result')
    assert.strictEqual(first.attemptsLeft, 0)
    paul.emit('game:guess', { roomCode, text: 'Encore faux' })
    const second = await paul.waitFor('game:guess-result')
    assert.strictEqual(second.ok, false)
    assert.strictEqual(second.reason, 'NO_ATTEMPT_LEFT')
  })
})

describe('Entre deux parties', () => {
  test('« Lancer » depuis le salon remet les scores à zéro', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    await startGame(host, roomCode)
    const room = server.roomRepository.get(roomCode)
    room.players[0].score = 120
    room.gameState = 'finished'
    const start = await startGame(host, roomCode)
    assert.strictEqual(start.players[0].score, 0)
  })

  test('arrivées fermées en pleine partie : une fois la partie finie, on peut entrer', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.emit('room:settings', { roomCode, lateJoin: false })
    await host.waitFor('room:state', s => s.settings.lateJoin === false)
    server.roomRepository.get(roomCode).gameState = 'finished'
    const lea = await server.connect()
    await joinRoom(lea, roomCode, 'Lea')
  })
})

test('room:create ne garde que des thèmes en texte (ils sortent sur l’accueil et l’invitation)', async () => {
  const host = await server.connect()
  host.emit('room:create', { playerId: 'id-Hote', playerName: 'Hôte', categories: [{ a: 1 }, 'films', null, 'films'] })
  const { roomCode } = await host.waitFor('room:created')
  assert.deepStrictEqual(server.roomRepository.get(roomCode).categories, ['films'])
})

test('retirer le dernier joueur qui cherchait encore révèle sans attendre le chrono', async () => {
  const host = await server.connect()
  const roomCode = await createRoom(host)
  const paul = await server.connect()
  await joinRoom(paul, roomCode, 'Paul')
  await startGame(host, roomCode, { ...SPEED, attempts: 1 })
  for (const c of [host, paul]) c.emit('game:ready', { roomCode })
  await host.waitFor('game:go')
  host.emit('game:guess', { roomCode, text: 'Faux' })
  host.emit('game:guess', { roomCode, text: 'Faux', field: 'artist' })
  await host.waitFor('game:guess-result', r => r.field === 'artist')
  host.emit('room:kick', { roomCode, playerId: 'id-Paul' })
  await host.waitFor('game:reveal')
})
