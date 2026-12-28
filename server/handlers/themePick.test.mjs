/** « Le dernier choisit », en vrai : la révélation se prolonge, seul le dernier choisit. */
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert'
process.env.IOZYTEST_PICK_MS = '1500'
process.env.IOZYTEST_REVEAL_MS = '150'
const { startServer, createRoom, joinRoom, sleep } = await import('./socketTestKit.mjs')

const questions = ['films', 'jeux', 'series'].flatMap(category =>
  Array.from({ length: 10 }, (_, i) => ({
    id: `${category}${i}`, category, type: 'youtube', mediaUrl: `https://youtu.be/${category}${i}`,
    answer: `${category} ${'abcdefghij'[i].repeat(4)}`,
  })))

describe('Le dernier choisit', () => {
  let server
  before(async () => { server = await startServer() })
  after(async () => { await server.close() })

  /** Salon à deux, arrivé au choix d'avant le 4e extrait ; `last` est le client désigné */
  async function atPick() {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    host.emit('game:start', {
      roomCode, questions, questionCount: 6, defaultTimeLimit: 10,
      categories: ['films', 'jeux', 'series'], rules: { mode: 'classic', lastPicks: true },
    })
    await host.waitFor('game:start')
    host.emit('game:next', { roomCode, questionIndex: 0 })
    await host.waitFor('game:next', d => d.questionIndex === 1)
    host.emit('game:next', { roomCode, questionIndex: 1 })
    await host.waitFor('game:next', d => d.questionIndex === 2)
    const room = server.roomRepository.get(roomCode)
    room.game.transitionUntil = 0
    for (const client of [host, paul]) client.emit('game:ready', { roomCode })
    const go = await host.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    host.emit('game:reveal-now', { roomCode })
    const { game } = await host.waitFor('room:state', s => !!s.game?.themePick)
    const [last, first] = game.themePick.playerId === 'id-Paul' ? [paul, host] : [host, paul]
    return { host, last, first, roomCode, pick: game.themePick }
  }

  test('le premier ne peut pas choisir, « Suivant » n’y fait rien, le dernier choisit', async () => {
    const { host, last, first, roomCode, pick } = await atPick()
    first.emit('game:pick-theme', { roomCode, theme: pick.themes[0] })
    host.emit('game:next', { roomCode, questionIndex: 2 })
    host.emit('game:skip-vote', { roomCode })
    await sleep(100)
    assert.strictEqual(server.roomRepository.get(roomCode).currentQuestionIndex, 2)
    last.emit('game:pick-theme', { roomCode, theme: 12 })
    assert.strictEqual((await last.waitFor('error')).code, 'INVALID_PAYLOAD')
    last.emit('game:pick-theme', { roomCode, theme: pick.themes[1] })
    const next = await host.waitFor('game:next', d => d.questionIndex === 3)
    assert.strictEqual(next.currentQuestion.category, pick.themes[1])
    assert.strictEqual(next.currentQuestion.answer, undefined)
  })

  test('en pause le choix attend, sans choix la partie repart', async () => {
    const { host, last, roomCode, pick } = await atPick()
    host.emit('game:pause', { roomCode })
    await host.waitFor('game:paused')
    last.emit('game:pick-theme', { roomCode, theme: pick.themes[0] })
    await sleep(1700)
    assert.strictEqual(server.roomRepository.get(roomCode).currentQuestionIndex, 2)
    host.emit('game:resume', { roomCode })
    const next = await host.waitFor('game:next', d => d.questionIndex === 3)
    assert.ok(pick.themes.includes(next.currentQuestion.category))
  })
})
