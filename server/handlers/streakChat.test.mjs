/**
 * Séries (« en feu ») et petit chat de partie.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, startGame, sleep, SPEED, CLASSIC } from './socketTestKit.mjs'
import { applyStreaks, resetStreaks, STREAK_BONUS } from '../domain/streak.js'
import { tryChat, normalizeChatMessage, CHAT_COOLDOWN_MS, CHAT_MAX_LENGTH } from '../domain/chat.js'
import { toPublicPlayer } from '../domain/room.js'

const player = (id, extra = {}) => ({ id, score: 0, ...extra })

describe('Séries (calcul)', () => {
  test('trois d’affilée : en feu, bonus à la rapidité ; un raté éteint la série', () => {
    const room = { players: [player('a'), player('b'), player('anim', { isAnimator: true })] }
    for (let i = 0; i < 2; i += 1) {
      const points = { a: 80 }
      const r = applyStreaks(room, ['a'], points)
      assert.deepStrictEqual(r.streakBonus, {})
      assert.strictEqual(points.a, 80)
    }
    const points = { a: 80 }
    const third = applyStreaks(room, ['a'], points)
    assert.strictEqual(third.streaks.a, 3)
    assert.strictEqual(third.streaks.b, 0)
    assert.strictEqual(third.streaks.anim, undefined, 'l’animateur n’a pas de série')
    assert.deepStrictEqual(third.streakBonus, { a: STREAK_BONUS })
    assert.strictEqual(points.a, 80 + STREAK_BONUS)
    assert.strictEqual(room.players[0].score, STREAK_BONUS)

    const missed = applyStreaks(room, [], {})
    assert.deepStrictEqual(missed.streakEnded, [{ playerId: 'a', length: 3 }])
    assert.strictEqual(room.players[0].streak, 0)
  })

  test('classique : la série compte, sans bonus ; une série courte s’éteint sans annonce', () => {
    const room = { players: [player('a')] }
    applyStreaks(room, ['a'])
    applyStreaks(room, ['a'])
    const r = applyStreaks(room, ['a'])
    assert.strictEqual(r.streaks.a, 3)
    assert.deepStrictEqual(r.streakBonus, {})
    assert.strictEqual(room.players[0].score, 0)

    const short = { players: [player('b', { streak: 2 })] }
    assert.deepStrictEqual(applyStreaks(short, []).streakEnded, [])
    resetStreaks(room)
    assert.strictEqual(room.players[0].streak, 0)
  })

  test('la série est publique, 0 par défaut', () => {
    assert.strictEqual(toPublicPlayer(player('a')).streak, 0)
    assert.strictEqual(toPublicPlayer(player('a', { streak: 4 })).streak, 4)
  })
})

describe('Chat (calcul)', () => {
  test('dès le salon, jamais pendant qu’on devine, un message à la fois', () => {
    const p = player('a')
    assert.strictEqual(tryChat({ gameState: 'waiting' }, player('w'), 0), true, 'au salon : ouvert')
    const guessing = { gameState: 'playing', game: { startedAt: 1, validatedAnswers: {} } }
    assert.strictEqual(tryChat(guessing, p, 0), false, 'on devine : fermé')
    assert.strictEqual(tryChat({ ...guessing, pause: { reason: 'host' } }, p, 0), false, 'pause en devinette : fermé')
    const reveal = { gameState: 'playing', game: { startedAt: 1, validatedAnswers: { _validated: true } } }
    assert.strictEqual(tryChat(reveal, p, 1000), true)
    assert.strictEqual(tryChat(reveal, p, 1000 + CHAT_COOLDOWN_MS - 1), false)
    const between = { gameState: 'playing', game: { startedAt: null } }
    assert.strictEqual(tryChat(between, p, 1000 + CHAT_COOLDOWN_MS), true, 'avant le « go » : ouvert')
  })

  test('le message est nettoyé et coupé', () => {
    assert.strictEqual(normalizeChatMessage('  gg\n\u0007 bien   joué '), 'gg bien joué')
    assert.strictEqual(normalizeChatMessage('   '), null)
    assert.strictEqual(normalizeChatMessage(42), null)
    assert.strictEqual(Array.from(normalizeChatMessage('é'.repeat(200))).length, CHAT_MAX_LENGTH)
  })
})

describe('En partie', () => {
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

  test('le message part à toute la salle, sauf pendant qu’on devine', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')

    // Dès le salon
    paul.emit('game:chat', { roomCode, text: 'au salon' })
    assert.deepStrictEqual(await host.waitFor('game:chat'), { playerId: 'id-Paul', text: 'au salon' })
    await sleep(CHAT_COOLDOWN_MS)

    await startGame(host, roomCode, SPEED)
    // Avant le « go » : ouvert
    paul.emit('game:chat', { roomCode, text: ' salut ' })
    assert.deepStrictEqual(await host.waitFor('game:chat'), { playerId: 'id-Paul', text: 'salut' })

    paul.emit('game:chat', { roomCode, text: { naruto: true } })
    await sleep(100)
    assert.strictEqual(paul.errors().at(-1)?.code, 'INVALID_PAYLOAD')

    for (const c of [host, paul]) c.emit('game:ready', { roomCode })
    const go = await paul.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + CHAT_COOLDOWN_MS)
    paul.emit('game:chat', { roomCode, text: 'C’est le Roi Lion' })
    await sleep(100)
    assert.strictEqual(host.received('game:chat').length, 2, 'on devine : rien ne part')

    host.emit('game:reveal-now', { roomCode })
    await host.waitFor('game:answers-validated')
    paul.emit('game:chat', { roomCode, text: 'trop facile' })
    await sleep(100)
    assert.strictEqual(host.received('game:chat').at(-1).text, 'trop facile')
  })

  test('une danse au salon se voit chez tous, une à la fois, jamais en partie', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')

    paul.emit('room:dance', { roomCode })
    paul.emit('room:dance', { roomCode })
    assert.deepStrictEqual(await host.waitFor('room:dance'), { playerId: 'id-Paul', count: 1 })
    const outsider = await server.connect()
    outsider.emit('room:dance', { roomCode })
    await sleep(100)
    assert.strictEqual(host.received('room:dance').length, 1)

    await startGame(host, roomCode, SPEED)
    host.emit('room:dance', { roomCode })
    await sleep(100)
    assert.strictEqual(host.received('room:dance').length, 1, 'en partie sans télé : rien ne part')

    server.roomRepository.get(roomCode).screen = { connected: true, socketId: 'tele' }
    host.emit('room:dance', { roomCode })
    assert.deepStrictEqual((await paul.waitFor('room:dance', d => d.playerId === 'id-Hugo')).count, 1)
  })

  test('une série de trois rapporte le bonus, annoncé avec la validation', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')
    await startGame(host, roomCode, SPEED)
    // Paul a déjà trouvé les deux extraits précédents
    const room = server.roomRepository.get(roomCode)
    room.players.find(p => p.id === 'id-Paul').streak = 2
    room.players.find(p => p.id === 'id-Hugo').streak = 4

    for (const c of [host, paul]) c.emit('game:ready', { roomCode })
    const go = await paul.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    paul.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    const result = await paul.waitFor('game:guess-result')
    assert.strictEqual(result.correct, true)
    host.emit('game:reveal-now', { roomCode })

    const validated = await host.waitFor('game:answers-validated')
    assert.strictEqual(validated.streaks['id-Paul'], 3)
    assert.strictEqual(validated.streaks['id-Hugo'], 0)
    assert.deepStrictEqual(validated.streakBonus, { 'id-Paul': STREAK_BONUS })
    assert.deepStrictEqual(validated.streakEnded, [{ playerId: 'id-Hugo', length: 4 }])
    assert.strictEqual(validated.roundPoints['id-Paul'], result.points + STREAK_BONUS)
    const paulPublic = validated.players.find(p => p.id === 'id-Paul')
    assert.strictEqual(paulPublic.streak, 3)
    assert.strictEqual(paulPublic.score, result.points + STREAK_BONUS)
  })
})
