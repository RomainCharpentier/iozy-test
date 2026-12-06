/**
 * Séries (« en feu ») et réactions en direct.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, startGame, sleep, SPEED, CLASSIC } from './socketTestKit.mjs'
import { applyStreaks, resetStreaks, STREAK_BONUS } from '../domain/streak.js'
import { tryReact, REACTION_COOLDOWN_MS } from '../domain/reactions.js'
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

describe('Réactions (calcul)', () => {
  test('en partie seulement, hors pause, une à la fois', () => {
    const p = player('a')
    assert.strictEqual(tryReact({ gameState: 'waiting' }, p, 0), false)
    assert.strictEqual(tryReact({ gameState: 'playing', pause: { reason: 'host' } }, p, 0), false)
    const room = { gameState: 'playing', pause: null }
    assert.strictEqual(tryReact(room, p, 1000), true)
    assert.strictEqual(tryReact(room, p, 1000 + REACTION_COOLDOWN_MS - 1), false)
    assert.strictEqual(tryReact(room, p, 1000 + REACTION_COOLDOWN_MS), true)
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

  test('la réaction part à toute la salle, une liste fermée', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')

    // Pas avant la partie
    paul.emit('game:react', { roomCode, reaction: 'bravo' })
    await sleep(100)
    assert.strictEqual(host.received('game:reaction').length, 0)

    await startGame(host, roomCode, CLASSIC)
    paul.emit('game:react', { roomCode, reaction: 'bravo' })
    const seen = await host.waitFor('game:reaction')
    assert.deepStrictEqual(seen, { playerId: 'id-Paul', reaction: 'bravo' })

    paul.emit('game:react', { roomCode, reaction: 'La réponse est Naruto' })
    await sleep(100)
    assert.strictEqual(paul.errors().at(-1)?.code, 'INVALID_PAYLOAD')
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
