/**
 * Robustesse du multijoueur (audit du 2026-12-05) : double « Suivant », départ d'un joueur
 * pendant la devinette, deux onglets pour le même joueur. Vrai serveur, vrais clients.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, sleep, SPEED, CLASSIC, QUESTIONS } from './socketTestKit.mjs'

const Q3 = [...QUESTIONS, { id: 'q3', category: 'pop', mediaUrl: 'https://youtu.be/ccccccccccc', answer: 'Trois', timeLimit: 10 }]

// Lu à l'import des handlers, par startServer
process.env.IOZYTEST_GAME_GRACE_MS = '150'
process.env.IOZYTEST_GRACE_MS = '100'
process.env.IOZYTEST_ALONE_GRACE_MS = '600'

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

  test('l’hôte seul part envoyer son lien : le salon l’attend plus longtemps', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    host.close()
    await sleep(300)
    assert.ok(server.roomRepository.get(roomCode), 'encore ouvert après la grâce ordinaire')
    await sleep(600)
    assert.strictEqual(server.roomRepository.get(roomCode), undefined)
  })

  test('un ami entre pendant l’absence de l’hôte : il n’attend pas cinq minutes', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    host.close()
    await sleep(50)
    await joinRoom(paul, roomCode, 'Paul')
    await paul.waitFor('room:state', s => s.hostPlayerId === 'id-Paul', 400)
  })

  test('un ami ne fait que passer pendant l’absence de l’hôte : il retrouve son salon et son rôle', async () => {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const { sessionToken } = host.received('room:created')[0]
    host.close()
    await sleep(30)
    const paul = await server.connect()
    await joinRoom(paul, roomCode, 'Paul')
    paul.close()
    await sleep(300) // plus que les 150 ms laissées à l'hôte quand quelqu'un l'attend
    const back = await server.connect()
    back.emit('room:rejoin', { roomCode, playerId: 'id-Hugo', sessionToken })
    await back.waitFor('room:rejoined')
    assert.strictEqual(server.roomRepository.get(roomCode).hostPlayerId, 'id-Hugo')
  })

  test('rechargé pendant la révélation : les points de la manche arrivent en dernier', async () => {
    const { host, paul, roomCode } = await playing()
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal')
    const order = []
    paul.socket.onAny(event => order.push(event))
    paul.emit('game:get-state', { roomCode })
    await sleep(100)
    assert.ok(order.lastIndexOf('room:state') > order.lastIndexOf('game:start'), order.join())
  })

  describe('téléphone verrouillé plus longtemps que la grâce', () => {
    const scoreOf = (room, id) => room.players.find(p => p.id === id)?.score

    /** Paul trouve le premier extrait, puis son téléphone se verrouille */
    async function pausedPhone() {
      const host = await server.connect()
      const paul = await server.connect()
      const roomCode = await createRoom(host)
      const { sessionToken } = await joinRoom(paul, roomCode, 'Paul')
      host.emit('game:start', { roomCode, questions: Q3, defaultTimeLimit: 10, rules: CLASSIC })
      await host.waitFor('game:start')
      for (const c of [host, paul]) c.emit('game:ready', { roomCode })
      await host.waitFor('game:go')
      paul.emit('game:answer', { roomCode, answer: 'Le Roi Lion' })
      await paul.waitFor('game:answer-stored')
      host.emit('game:reveal-now', { roomCode })
      await host.waitFor('game:reveal')
      const room = server.roomRepository.get(roomCode)
      assert.ok(scoreOf(room, 'id-Paul') > 0)
      return { host, paul, roomCode, sessionToken, room, score: scoreOf(room, 'id-Paul') }
    }

    test('il revient avec sa place et son score, même si les arrivées sont fermées', async () => {
      const { host, paul, roomCode, sessionToken, room, score } = await pausedPhone()
      host.emit('room:settings', { roomCode, lateJoin: false })
      paul.close()
      await sleep(400)
      assert.strictEqual(scoreOf(room, 'id-Paul'), score, 'sa place attend')

      const back = await server.connect()
      back.emit('room:rejoin', { roomCode, playerId: 'id-Paul', sessionToken })
      const { room: state } = await back.waitFor('room:rejoined')
      assert.strictEqual(scoreOf(state, 'id-Paul'), score)
      await sleep(300)
      assert.strictEqual(room.players.find(p => p.id === 'id-Paul').connected, true)
    })

    test('l’hôte verrouillé passe la main mais garde son score', async () => {
      const { host, paul, room } = await pausedPhone()
      host.close()
      await paul.waitFor('room:state', s => s.hostPlayerId === 'id-Paul')
      assert.deepStrictEqual(room.players.map(p => [p.id, p.isHost]), [['id-Hugo', false], ['id-Paul', true]])
    })

    test('la partie finie, ou une autre lancée : la place se libère', async () => {
      const { host, paul, roomCode, room } = await pausedPhone()
      paul.close()
      await sleep(200)
      host.emit('game:restart', { roomCode })
      await host.waitFor('game:start')
      await host.waitFor('room:state', s => s.players.length === 1)
      assert.strictEqual(room.gameState, 'playing')
    })

    test('plus personne : le salon ferme', async () => {
      const { host, paul, roomCode } = await pausedPhone()
      paul.close()
      await sleep(200)
      host.close()
      await sleep(500)
      assert.strictEqual(server.roomRepository.get(roomCode), undefined)
    })
  })
})
