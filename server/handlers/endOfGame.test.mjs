/**
 * Phase 3 « Une fin qui raconte » : récapitulatif de la partie (A-04), classement de la
 * soirée (N-07) et réponses acceptées.
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import { setupGameHandlers, REVEAL_MS } from './gameHandlers.js'
import { setupRoomHandlers } from './roomHandlers.js'
import { createRoom, addPlayer, getRoomState, toPublicQuestion } from '../domain/room.js'
import { cleanAliases, isValidAliases } from '../domain/questionAliases.js'
import { matchesAnswer } from '../domain/answerUtils.js'
import { suggestionsFor } from '../domain/bank.js'
import { roomRepository } from '../infrastructure/roomRepository.js'

const CODE = 'FIN001'

function createMockSocket(socketId) {
  const events = {}
  const emitted = []
  return {
    id: socketId,
    on(event, handler) { events[event] = handler },
    off() {},
    emit(event, data) { emitted.push({ event, data }) },
    join() {},
    leave() {},
    connected: true,
    _trigger(event, data) { return events[event]?.(data) },
    _emitted(event) { return emitted.filter(e => e.event === event).map(e => e.data) }
  }
}

function createMockIO() {
  const events = []
  return {
    to() { return { emit(event, data) { events.push({ event, data }) } } },
    _events(event) { return events.filter(e => e.event === event).map(e => e.data) }
  }
}

const QUESTIONS = [
  { id: 'q1', answer: 'Fruits Basket', mediaUrl: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', startTime: 5, duration: 90, timeLimit: 20, fields: { artist: 'Ritsuko Okazaki' } },
  { id: 'q2', answer: 'Naruto', aliases: ['Naruto Shippuden'], mediaUrl: 'https://www.youtube.com/watch?v=bbbbbbbbbbb', timeLimit: 20 }
]
const SPEED = { mode: 'speed', hintAtStart: true, typingHelp: true }

describe('Fin de partie (A-04, N-07)', () => {
  let io, host, paul

  test.beforeEach(() => {
    roomRepository.rooms.clear()
    io = createMockIO()
    host = createMockSocket('s-host')
    paul = createMockSocket('s-paul')
    const room = createRoom(CODE, 'host', 's-host', 'Hugo', ['anime'], 20)
    addPlayer(room, 'paul', 's-paul', 'Paul')
    roomRepository.create(room)
    for (const socket of [host, paul]) {
      setupRoomHandlers(socket, io)
      setupGameHandlers(socket, io)
    }
  })
  test.afterEach(() => {
    roomRepository.clearGameTimer(CODE)
    roomRepository.rooms.clear()
  })

  /** Une partie de deux extraits : Hugo trouve le 1er à 2 s, Paul écrit « Furuba » ; personne n'a le 2e */
  function playGame(t, start = 'game:start') {
    if (start === 'game:start') t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
    host._trigger(start, { roomCode: CODE, questions: QUESTIONS, defaultTimeLimit: 20, rules: SPEED })
    const room = roomRepository.get(CODE)
    room.questions = room.questions.map(q => ({ ...q })).sort((a, b) => a.id.localeCompare(b.id))
    // Question 1
    for (const s of [host, paul]) s._trigger('game:ready', { roomCode: CODE })
    t.mock.timers.tick(1000)
    t.mock.timers.tick(2000)
    host._trigger('game:guess', { roomCode: CODE, text: 'fruits basket' })
    for (let i = 0; i < 3; i++) paul._trigger('game:guess', { roomCode: CODE, text: 'Furuba' })
    // Tout le monde a fini : révélation, puis la suite
    t.mock.timers.tick(REVEAL_MS)
    // Question 2 : personne
    for (const s of [host, paul]) s._trigger('game:ready', { roomCode: CODE })
    t.mock.timers.tick(4000)
    t.mock.timers.tick(20000)
    t.mock.timers.tick(REVEAL_MS)
    return roomRepository.get(CODE)
  }

  test('game:end porte le récapitulatif : réponses, champs, qui a trouvé et en combien de temps', (t) => {
    const room = playGame(t)
    assert.strictEqual(room.gameState, 'finished')
    const end = io._events('game:end').at(-1)
    assert.ok(end, 'game:end émis')
    const [r1, r2] = end.recap.rounds
    assert.strictEqual(end.recap.mode, 'speed')
    assert.deepStrictEqual([r1.index, r1.answer, r1.fields.artist], [0, 'Fruits Basket', 'Ritsuko Okazaki'])
    assert.deepStrictEqual(r1.found, ['host'])
    assert.strictEqual(r1.foundAt.host, 2000)
    assert.strictEqual(r1.answers.paul, 'Furuba')
    assert.ok(r1.roundPoints.host > 100, 'premier à trouver')
    // De quoi réécouter au même départ
    assert.strictEqual(r1.mediaUrl, QUESTIONS[0].mediaUrl)
    assert.strictEqual(r1.startTime, 5)
    assert.strictEqual(typeof r1.startFraction, 'number')
    assert.deepStrictEqual(r2.found, [])
    // Un invité qui recharge retrouve le même récapitulatif
    assert.deepStrictEqual(getRoomState(room).recap, end.recap)
  })

  test('le classement final reste entier après un départ, pour qui recharge', (t) => {
    const room = playGame(t)
    const end = io._events('game:end').at(-1)
    host._trigger('room:leave', { roomCode: CODE })
    const state = getRoomState(room)
    assert.deepStrictEqual(state.players.map(p => p.id), ['paul'])
    assert.deepStrictEqual(state.finalPlayers, end.players)
    assert.deepStrictEqual(state.finalPlayers.map(p => p.id), ['host', 'paul'])
    // Une nouvelle partie l'oublie
    paul._trigger('game:start', { roomCode: CODE, questions: QUESTIONS, defaultTimeLimit: 20, rules: SPEED })
    assert.strictEqual(getRoomState(roomRepository.get(CODE)).finalPlayers, null)
  })

  test('classement de la soirée : points cumulés et victoires sur deux parties', (t) => {
    playGame(t)
    let evening = io._events('game:end').at(-1).evening
    assert.strictEqual(evening.games, 1)
    assert.deepStrictEqual(evening.players.map(p => [p.id, p.wins]), [['host', 1], ['paul', 0]])
    const firstPoints = evening.players[0].points

    playGame(t, 'game:restart')
    evening = io._events('game:end').at(-1).evening
    assert.strictEqual(evening.games, 2)
    assert.strictEqual(evening.players[0].points, firstPoints * 2)
    assert.strictEqual(evening.players[0].wins, 2)
    assert.deepStrictEqual(getRoomState(roomRepository.get(CODE)).evening, evening)
  })

  test('les autres réponses acceptées restent secrètes, comptent, et entrent dans les suggestions', () => {
    const q2 = QUESTIONS[1]
    assert.ok(!('aliases' in toPublicQuestion(q2)), 'jamais avant la révélation')
    assert.ok(matchesAnswer('naruto shippuden', q2))
    assert.ok(suggestionsFor([{ ...q2, category: 'anime' }], ['anime']).includes('Naruto Shippuden'))
    assert.deepStrictEqual(cleanAliases(['  Furuba ', 'furuba', 'Fruits Basket', '', 42], 'Fruits Basket'), ['Furuba'])
    assert.ok(isValidAliases(['a', 'b']))
    assert.ok(!isValidAliases(['x'.repeat(101)]))
    assert.ok(!isValidAliases('Furuba'))
  })
})
