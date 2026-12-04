import { test, describe } from 'node:test'
import assert from 'node:assert'
import { setupRoomHandlers } from './roomHandlers.js'
import {
  createRoom,
  addPlayer,
  issueSessionToken,
  generateRoomCode,
  getRoomPreview,
  ROOM_CODE_ALPHABET,
} from '../domain/room.js'
import { roomRepository } from '../infrastructure/roomRepository.js'
import { createExpressApp } from '../config/server.js'

const CODE = 'LOBBY2'

function createMockSocket(socketId) {
  const events = {}
  const emitted = []
  return {
    id: socketId,
    on(event, handler) {
      events[event] = handler
    },
    off() {},
    emit(event, data) {
      emitted.push({ event, data })
    },
    join() {},
    leave() {},
    connected: true,
    _trigger(event, data) {
      return events[event]?.(data)
    },
    _getEmitted() {
      return emitted
    },
  }
}

function createMockIO() {
  const sent = []
  return {
    to(target) {
      return {
        emit(event, data) {
          sent.push({ target, event, data })
        },
      }
    },
    sockets: { sockets: new Map() },
    _sent: sent,
  }
}

describe('Salon (phase 4) : codes, invitation, retrait', () => {
  test.afterEach(() => roomRepository.delete(CODE))

  test('les codes évitent 0, O, 1 et I, et un code déjà pris', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode()
      assert.match(code, /^[A-Z2-9]{6}$/)
      assert.doesNotMatch(code, /[01OI]/)
    }
    assert.ok(!/[01OI]/.test(ROOM_CODE_ALPHABET))
    let first = null
    const code = generateRoomCode((c) => {
      if (first === null) {
        first = c
        return true
      }
      return false
    })
    assert.notStrictEqual(code, first)
  })

  test("l'aperçu dit qui invite et qui est là, sans identifiant ni jeton", () => {
    const room = createRoom(CODE, 'host-id', 'socket-host', 'Romain', ['pop'], 20, '🎸')
    addPlayer(room, 'guest-id', 'socket-guest', 'Léa', '🎧')
    issueSessionToken(room, 'host-id')
    const preview = getRoomPreview(room)
    assert.deepStrictEqual(preview.host, { name: 'Romain', avatar: '🎸' })
    assert.strictEqual(preview.players.length, 2)
    assert.strictEqual(preview.phase, 'waiting')
    const json = JSON.stringify(preview)
    assert.ok(!json.includes('host-id') && !json.includes('socket-'), json)
  })

  test('GET /api/rooms/:code : 404 en français, code sans souci de casse', async () => {
    const room = createRoom(CODE, 'host-id', 'socket-host', 'Romain', ['pop'], 20)
    roomRepository.create(room)
    const app = createExpressApp({ writeGuard: (req, res, next) => next() })
    const server = app.listen(0)
    try {
      const { port } = server.address()
      const ok = await fetch(`http://127.0.0.1:${port}/api/rooms/${CODE.toLowerCase()}`)
      assert.strictEqual(ok.status, 200)
      assert.strictEqual((await ok.json()).host.name, 'Romain')
      const missing = await fetch(`http://127.0.0.1:${port}/api/rooms/ZZZZZZ`)
      assert.strictEqual(missing.status, 404)
      assert.match((await missing.json()).error, /Aucun salon/)
    } finally {
      server.close()
    }
  })

  test("l'hôte retire un joueur : il est prévenu et ne revient pas", async () => {
    const room = createRoom(CODE, 'host-id', 'socket-host', 'Romain', ['pop'], 20)
    addPlayer(room, 'guest-id', 'socket-guest', 'Léa')
    const guestToken = issueSessionToken(room, 'guest-id')
    roomRepository.create(room)
    const io = createMockIO()
    const host = createMockSocket('socket-host')
    const guest = createMockSocket('socket-guest')
    const other = createMockSocket('socket-other')
    for (const s of [host, guest, other]) setupRoomHandlers(s, io)

    // Un invité ne retire personne
    await guest._trigger('room:kick', { roomCode: CODE, playerId: 'host-id' })
    assert.ok(guest._getEmitted().some((e) => e.data?.code === 'UNAUTHORIZED'))

    await host._trigger('room:kick', { roomCode: CODE, playerId: 'guest-id' })
    assert.strictEqual(roomRepository.get(CODE).players.length, 1)
    assert.ok(io._sent.some((e) => e.target === 'socket-guest' && e.event === 'room:kicked'))

    // Même jeton, même identifiant : refusé
    await other._trigger('room:join', {
      roomCode: CODE,
      playerId: 'guest-id',
      playerName: 'Léa',
      sessionToken: guestToken,
    })
    assert.ok(other._getEmitted().some((e) => e.event === 'error' && e.data.code === 'KICKED'))
    assert.strictEqual(roomRepository.get(CODE).players.length, 1)
  })

  test('rejoindre avec un code en minuscules', async () => {
    roomRepository.create(createRoom(CODE, 'host-id', 'socket-host', 'Romain', ['pop'], 20))
    const io = createMockIO()
    const guest = createMockSocket('socket-guest')
    setupRoomHandlers(guest, io)
    await guest._trigger('room:join', {
      roomCode: CODE.toLowerCase(),
      playerId: '11111111-1111-4111-8111-111111111111',
      playerName: 'Léa',
    })
    assert.ok(guest._getEmitted().some((e) => e.event === 'room:joined'), JSON.stringify(guest._getEmitted()))
  })
})
