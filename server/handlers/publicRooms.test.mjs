/**
 * Salons publics : l'hôte rend son salon public, il apparaît dans `GET /api/rooms/public`
 * (jamais un salon privé, jamais un identifiant), plafonné à PUBLIC_MAX_PLAYERS.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, sleep } from './socketTestKit.mjs'
import { createExpressApp } from '../config/server.js'
import { createWriteGuard } from '../config/writeGuard.js'
import { createLinkHandlers } from './linkHandlers.js'
import { PUBLIC_MAX_PLAYERS, listPublicRooms } from '../domain/room.js'

const noFetch = async () => { throw new Error('aucun réseau en test') }

let server
let api

before(async () => {
  server = await startServer()
  const app = createExpressApp({
    writeGuard: createWriteGuard({ env: {}, fetchImpl: noFetch, log: () => {} }),
    linkHandlers: createLinkHandlers({ fetchImpl: noFetch }),
  })
  const http = app.listen(0)
  await new Promise(resolve => http.once('listening', resolve))
  api = { url: `http://127.0.0.1:${http.address().port}`, close: () => new Promise(r => http.close(r)) }
})

after(async () => {
  await api.close()
  await server.close()
})

beforeEach(() => {
  for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
  server.roomRepository.rooms.clear()
})

const listPublic = async () => (await (await fetch(`${api.url}/api/rooms/public`)).json()).rooms

async function hostRoom(name = 'Hugo') {
  const host = await server.connect()
  host.emit('room:create', { playerId: `id-${name}`, playerName: name, categories: ['pop'] })
  const { roomCode } = await host.waitFor('room:created')
  return { host, roomCode }
}

describe('Salons publics', () => {
  test('privé par défaut, public sur réglage de l’hôte, listé sans identifiant', async () => {
    const { host, roomCode } = await hostRoom()
    const priv = await hostRoom('Zoé')
    assert.deepStrictEqual(await listPublic(), [])

    host.emit('room:settings', { roomCode, isPublic: true })
    const state = await host.waitFor('room:state', s => s.settings.isPublic === true)
    assert.strictEqual(state.settings.maxPlayers, PUBLIC_MAX_PLAYERS)

    const rooms = await listPublic()
    assert.strictEqual(rooms.length, 1)
    assert.strictEqual(rooms[0].code, roomCode)
    assert.strictEqual(rooms[0].host.name, 'Hugo')
    assert.strictEqual(rooms[0].players, 1)
    assert.strictEqual(rooms[0].phase, 'waiting')
    assert.ok(!JSON.stringify(rooms).includes('id-Hugo'), 'jamais le playerId')
    assert.ok(!JSON.stringify(rooms).includes(priv.roomCode), 'jamais un salon privé')

    host.emit('room:settings', { roomCode, isPublic: false })
    await host.waitFor('room:state', s => s.settings.isPublic === false)
    assert.deepStrictEqual(await listPublic(), [])
  })

  test('seul l’hôte rend public ; une valeur qui n’est pas un booléen est refusée', async () => {
    const { host, roomCode } = await hostRoom()
    const paul = await server.connect()
    paul.emit('room:join', { roomCode, playerId: 'id-Paul', playerName: 'Paul' })
    await paul.waitFor('room:joined')
    paul.emit('room:settings', { roomCode, isPublic: true })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')
    host.emit('room:settings', { roomCode, isPublic: 'oui' })
    assert.strictEqual((await host.waitFor('error')).code, 'INVALID_PAYLOAD')
    assert.deepStrictEqual(await listPublic(), [])
  })

  test('plein : un nouveau joueur est refusé, un joueur déjà là revient', async () => {
    const { host, roomCode } = await hostRoom()
    host.emit('room:settings', { roomCode, isPublic: true })
    await host.waitFor('room:state', s => s.settings.isPublic === true)
    const tokens = {}
    for (let i = 1; i < PUBLIC_MAX_PLAYERS; i++) {
      const p = await server.connect()
      p.emit('room:join', { roomCode, playerId: `id-p${i}`, playerName: `P${i}` })
      tokens[i] = (await p.waitFor('room:joined')).sessionToken
      if (i === 1) tokens.client = p
    }
    const late = await server.connect()
    late.emit('room:join', { roomCode, playerId: 'id-late', playerName: 'Retard' })
    assert.strictEqual((await late.waitFor('error')).code, 'ROOM_FULL')

    const [listed] = await listPublic()
    assert.strictEqual(listed.full, true)
    assert.strictEqual(listed.players, PUBLIC_MAX_PLAYERS)

    // P1 recharge : il retrouve sa place avec son jeton
    tokens.client.close()
    await sleep(50)
    const back = await server.connect()
    back.emit('room:join', { roomCode, playerId: 'id-p1', playerName: 'P1', sessionToken: tokens[1] })
    assert.ok((await back.waitFor('room:joined')).room)
  })

  test('liste : salons ouverts d’abord, puis les plus remplis ; un salon sans personne connecté disparaît', () => {
    const room = (code, phase, n, connected = true, extra = {}) => ({
      code, gameState: phase, isPublic: true, createdAt: 1,
      players: Array.from({ length: n }, (_, i) => ({ id: `${code}-${i}`, name: `J${i}`, isHost: i === 0, connected })),
      ...extra,
    })
    const list = listPublicRooms([
      room('AAAAAA', 'playing', 5),
      room('BBBBBB', 'waiting', 2),
      room('CCCCCC', 'waiting', 4),
      room('DDDDDD', 'waiting', 3, false),
      room('EEEEEE', 'waiting', 9, true, { isPublic: false }),
    ])
    assert.deepStrictEqual(list.map(r => r.code), ['CCCCCC', 'BBBBBB', 'AAAAAA'])
  })
})

describe('Carte d’un joueur', () => {
  test('un invité sans compte n’a pas de carte ; un salon inconnu non plus', async () => {
    const { host, roomCode } = await hostRoom('Inès')
    const res = await fetch(`${api.url}/api/rooms/${roomCode}/players/id-Inès/card`)
    assert.strictEqual(res.status, 404)
    assert.strictEqual((await fetch(`${api.url}/api/rooms/ZZZZZZ/players/x/card`)).status, 404)
    host.close()
  })
})
