/**
 * F-03 : ne jamais bloquer une salle. La manche part quand tous sont prêts, ou
 * peu après le premier prêt ; le retardataire reçoit l'échéance de la salle.
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import { maybeStartQuestion, READY_WAIT_MS } from './gameHandlers.js'
import { createRoom, addPlayer } from '../domain/room.js'
import { startGame, nextQuestion } from '../domain/game.js'
import { roomRepository } from '../infrastructure/roomRepository.js'

const ROOM = 'WAIT01'
const WAIT = 40
const QUESTIONS = [
  { id: 'q1', category: 'pop', mediaUrl: 'https://youtu.be/a', answer: 'A' },
  { id: 'q2', category: 'pop', mediaUrl: 'https://youtu.be/b', answer: 'B' },
]

function createMockIO() {
  const events = []
  return {
    to(target) {
      return { emit: (event, data) => events.push({ target, event, data }) }
    },
    events,
  }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function setup() {
  roomRepository.rooms.clear()
  const room = createRoom(ROOM, 'host-id', 'socket-host', 'Romain', ['pop'], 20)
  addPlayer(room, 'paul-id', 'socket-paul', 'Paul')
  startGame(room, QUESTIONS, 20, null)
  roomRepository.rooms.set(ROOM, room)
  return room
}

describe('Attente plafonnée avant le « go » (F-03)', () => {
  // Les chronos de manche lancés par le « go » ne doivent pas survivre au test
  test.afterEach(() => {
    roomRepository.clearGameTimer(ROOM)
    roomRepository.rooms.clear()
  })

  test('8 s par défaut', () => {
    assert.strictEqual(READY_WAIT_MS, 8000)
  })

  test('un joueur qui ne charge jamais ne bloque pas la salle : go puis sync pour lui', async () => {
    const room = setup()
    const io = createMockIO()
    room.game.readyPlayers.add('host-id')

    assert.strictEqual(maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT }), false)
    assert.ok(room.game.readyDeadlineAt > Date.now(), 'échéance posée au premier prêt')
    assert.ok(!io.events.some(e => e.event === 'game:go'), 'pas de départ immédiat')

    await sleep(WAIT + 30)

    const go = io.events.find(e => e.event === 'game:go')
    assert.ok(go, 'la manche part sans Paul')
    assert.strictEqual(go.target, ROOM)
    assert.strictEqual(room.game.startedAt, go.data.goAt)

    // Paul reçoit l'échéance de la salle : il rattrape le chrono en cours
    const sync = io.events.find(e => e.event === 'game:sync')
    assert.ok(sync, 'game:sync envoyé au retardataire')
    assert.strictEqual(sync.target, 'socket-paul')
    assert.strictEqual(sync.data.questionIndex, 0)
    const deadline = sync.data.serverTime + sync.data.timeRemainingMs
    assert.strictEqual(deadline, go.data.goAt + room.game.durationMs)
    assert.ok(!io.events.some(e => e.event === 'game:sync' && e.target === 'socket-host'), 'rien pour qui était prêt')
  })

  test('tous prêts avant l\'échéance : un seul go, l\'échéance ne relance rien', async () => {
    const room = setup()
    const io = createMockIO()
    room.game.readyPlayers.add('host-id')
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT })
    room.game.readyPlayers.add('paul-id')
    assert.strictEqual(maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT }), true)

    await sleep(WAIT + 30)

    assert.strictEqual(io.events.filter(e => e.event === 'game:go').length, 1)
    assert.ok(!io.events.some(e => e.event === 'game:sync'))
  })

  test('le premier prêt coupé à l\'échéance : le prêt suivant relance l\'attente', async () => {
    const room = setup()
    addPlayer(room, 'lea-id', 'socket-lea', 'Léa')
    const io = createMockIO()
    room.game.readyPlayers.add('host-id')
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT })
    room.players.find(p => p.id === 'host-id').connected = false
    await sleep(WAIT + 30)
    assert.ok(!io.events.some(e => e.event === 'game:go'), 'personne de prêt : pas de départ')

    // Léa charge, Paul jamais
    room.game.readyPlayers.add('lea-id')
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT })
    await sleep(WAIT + 30)
    assert.strictEqual(io.events.filter(e => e.event === 'game:go').length, 1)
  })

  test('avec une télé, seule à avoir le son : on l\'attend deux fois plus', async () => {
    const room = setup()
    const io = createMockIO()
    room.screen = { connected: true, socketId: 'socket-tele' }
    room.game.readyPlayers = new Set(['host-id', 'paul-id'])
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: 100 })
    await sleep(140)
    assert.ok(!io.events.some(e => e.event === 'game:go'), 'pas encore : la télé charge')
    await sleep(100)
    assert.ok(io.events.some(e => e.event === 'game:go'), 'mais jamais bloqué')
  })

  test('personne de prêt : aucune échéance (rien ne part sans un joueur chargé)', async () => {
    const room = setup()
    const io = createMockIO()
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT })
    await sleep(WAIT + 30)
    assert.strictEqual(room.game.readyDeadlineAt, undefined)
    assert.ok(!io.events.some(e => e.event === 'game:go'))
  })

  test('une échéance d\'une question passée ne fait pas partir la suivante', async () => {
    const room = setup()
    const io = createMockIO()
    room.game.readyPlayers.add('host-id')
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: WAIT })

    // L'hôte passe à la question 2 avant l'échéance (vote, fin de partie…)
    nextQuestion(room)
    room.game.readyPlayers = new Set()
    room.game.goAt = null

    await sleep(WAIT + 30)
    assert.ok(!io.events.some(e => e.event === 'game:go'))
  })

  test('0 = attendre tout le monde, comme avant', async () => {
    const room = setup()
    const io = createMockIO()
    room.game.readyPlayers.add('host-id')
    maybeStartQuestion(io, ROOM, room, { readyWaitMs: 0 })
    await sleep(WAIT + 30)
    assert.ok(!io.events.some(e => e.event === 'game:go'))
  })
})
