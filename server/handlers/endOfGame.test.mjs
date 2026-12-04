/**
 * Phase 3 « Une fin qui raconte » : récapitulatif de la partie (A-04), classement de la
 * soirée (N-07), réponses acceptées et contestation (A-02).
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setupGameHandlers, REVEAL_MS } from './gameHandlers.js'
import { setupRoomHandlers } from './roomHandlers.js'
import { createRoom, addPlayer, getRoomState, toPublicQuestion } from '../domain/room.js'
import { cleanAliases, isValidAliases } from '../domain/questionAliases.js'
import { matchesAnswer } from '../domain/answerUtils.js'
import { suggestionsFor } from '../domain/bank.js'
import { roomRepository } from '../infrastructure/roomRepository.js'
import { loadContests } from '../infrastructure/contestRepository.js'

// Jamais le vrai data/ : la file « À vérifier » des tests vit dans un dossier temporaire
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-review-'))
process.env.CONTESTS_FILE = path.join(TMP, 'contests.json')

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

describe('Fin de partie (A-04, N-07, A-02)', () => {
  let io, host, paul

  test.beforeEach(() => {
    roomRepository.rooms.clear()
    fs.rmSync(process.env.CONTESTS_FILE, { force: true })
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

  test('contestation : le texte gardé par le serveur, l’hôte accepte, l’écriture vaut pour la soirée', async (t) => {
    playGame(t)
    paul._trigger('game:contest', { roomCode: CODE, questionIndex: 0 })
    const contests = io._events('game:contests').at(-1)
    assert.strictEqual(contests.length, 1)
    assert.deepStrictEqual([contests[0].text, contests[0].answer, contests[0].status], ['Furuba', 'Fruits Basket', 'pending'])

    // Hugo a trouvé : rien à contester ; Paul ne peut pas proposer deux fois
    host._trigger('game:contest', { roomCode: CODE, questionIndex: 0 })
    assert.strictEqual(host._emitted('error').at(-1).code, 'ALREADY_FOUND')
    paul._trigger('game:contest', { roomCode: CODE, questionIndex: 0 })
    assert.strictEqual(paul._emitted('error').at(-1).code, 'DUPLICATE')

    // Seul l'hôte tranche
    paul._trigger('game:contest-resolve', { roomCode: CODE, contestId: contests[0].id, accept: true })
    assert.strictEqual(paul._emitted('error').at(-1).code, 'UNAUTHORIZED')
    await host._trigger('game:contest-resolve', { roomCode: CODE, contestId: contests[0].id, accept: true })
    assert.strictEqual(io._events('game:contests').at(-1)[0].status, 'accepted')

    // Pour la soirée : « Furuba » est accepté ; les points de la partie ne bougent pas
    const room = roomRepository.get(CODE)
    const q1 = room.questions.find(q => q.id === 'q1')
    assert.ok(matchesAnswer('Furuba', q1))
    assert.strictEqual(room.players.find(p => p.id === 'paul').score, 0)
    assert.deepStrictEqual(room.lastRecap.rounds[0].aliases, ['Furuba'])

    // « À vérifier » : la proposition, sans nom de joueur
    const review = await loadContests()
    assert.strictEqual(review.length, 1)
    assert.deepStrictEqual([review[0].questionId, review[0].text], ['q1', 'Furuba'])
    assert.ok(!JSON.stringify(review).includes('Paul'))

    // « Rejouer » : la contestation est close, l'alias reste pour la soirée
    host._trigger('game:restart', { roomCode: CODE })
    const after = roomRepository.get(CODE)
    assert.deepStrictEqual(getRoomState(after).contests, [])
    assert.ok(matchesAnswer('Furuba', after.questionPool.find(q => q.id === 'q1')))
  })

  test('refusée : rien ne change ; pas de contestation pendant la partie', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
    host._trigger('game:start', { roomCode: CODE, questions: QUESTIONS, defaultTimeLimit: 20, rules: SPEED })
    paul._trigger('game:contest', { roomCode: CODE, questionIndex: 0 })
    assert.strictEqual(paul._emitted('error').at(-1).code, 'NOT_FINISHED')
    roomRepository.clearGameTimer(CODE)
    roomRepository.rooms.clear()
    t.mock.timers.reset()

    // Nouvelle salle pour la suite
    const room = createRoom(CODE, 'host', 's-host', 'Hugo', ['anime'], 20)
    addPlayer(room, 'paul', 's-paul', 'Paul')
    roomRepository.create(room)
    playGame(t)
    paul._trigger('game:contest', { roomCode: CODE, questionIndex: 0 })
    const id = io._events('game:contests').at(-1)[0].id
    await host._trigger('game:contest-resolve', { roomCode: CODE, contestId: id, accept: false })
    assert.strictEqual(io._events('game:contests').at(-1)[0].status, 'rejected')
    assert.ok(!matchesAnswer('Furuba', roomRepository.get(CODE).questions.find(q => q.id === 'q1')))
    assert.deepStrictEqual(await loadContests(), [])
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
