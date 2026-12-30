/**
 * Phase 2 « Une manche tendue » : essais jugés tout de suite et points à la vitesse
 * (A-01), indice à mi-chrono (A-11), révélation de 8 s et « Suivant » à la majorité
 * (A-05), réglages du salon lus par les invités (A-06), test du son (A-14).
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import { setupGameHandlers, REVEAL_MS } from './gameHandlers.js'
import { setupRoomHandlers } from './roomHandlers.js'
import { createRoom, addPlayer, getRoomState } from '../domain/room.js'
import { speedPoints, normalizeRules, MAX_ATTEMPTS } from '../domain/round.js'
import { roomRepository } from '../infrastructure/roomRepository.js'

const CODE = 'SPEED1'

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
    _trigger(event, data) { if (events[event]) events[event](data) },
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
  { id: 'q1', answer: 'Le Roi Lion', hint: 'Disney', timeLimit: 20, fields: { artist: 'Elton John' }, guess: ['artist'] },
  { id: 'q2', answer: 'Song 2', timeLimit: 20 }
]
const SPEED = { mode: 'speed', hintAtStart: false, typingHelp: true }

describe('Manche « rapidité » (A-01, A-05, A-11)', () => {
  let io, host, paul, lea

  test.beforeEach(() => {
    roomRepository.rooms.clear()
    io = createMockIO()
    host = createMockSocket('s-host')
    paul = createMockSocket('s-paul')
    lea = createMockSocket('s-lea')
    const room = createRoom(CODE, 'host', 's-host', 'Hugo', ['pop'], 20)
    addPlayer(room, 'paul', 's-paul', 'Paul')
    addPlayer(room, 'lea', 's-lea', 'Léa')
    roomRepository.create(room)
    for (const socket of [host, paul, lea]) {
      setupRoomHandlers(socket, io)
      setupGameHandlers(socket, io)
    }
  })
  test.afterEach(() => {
    roomRepository.clearGameTimer(CODE)
    roomRepository.rooms.clear()
  })

  /** Partie lancée, chrono parti il y a `elapsedMs` */
  function startRound(t, elapsedMs = 0) {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
    host._trigger('game:start', { roomCode: CODE, questions: QUESTIONS, defaultTimeLimit: 20, rules: SPEED })
    for (const s of [host, paul, lea]) s._trigger('game:ready', { roomCode: CODE })
    t.mock.timers.tick(1000) // « go »
    const room = roomRepository.get(CODE)
    room.questions = QUESTIONS // ordre connu
    assert.ok(room.game.startedAt, 'chrono parti')
    if (elapsedMs) t.mock.timers.tick(elapsedMs)
    return room
  }

  test('barème : 100 au départ, 40 à la fin, plafond 60 après l’indice', () => {
    assert.strictEqual(speedPoints(0, 20000), 100)
    assert.strictEqual(speedPoints(2000, 20000), 94)
    assert.strictEqual(speedPoints(12000, 20000), 64)
    assert.strictEqual(speedPoints(20000, 20000), 40)
    assert.strictEqual(speedPoints(12000, 20000, { hintShown: true }), 60)
  })

  test('règles : un client d’avant (sans règles) joue en classique', () => {
    assert.strictEqual(normalizeRules(undefined).mode, 'classic')
    assert.strictEqual(normalizeRules({ mode: 'speed' }).mode, 'speed')
    assert.strictEqual(normalizeRules('speed'), null)
  })

  test('deux joueurs justes à 2 s et 12 s n’ont pas le même score ; le premier a +20', (t) => {
    const room = startRound(t, 2000)
    host._trigger('game:guess', { roomCode: CODE, text: 'roi lion' })
    const hugo = host._emitted('game:guess-result').at(-1)
    assert.deepStrictEqual([hugo.ok, hugo.correct, hugo.first, hugo.points, hugo.atMs], [true, true, true, 114, 2000])

    t.mock.timers.tick(10000) // 12 s : l'indice est affiché depuis mi-chrono
    lea._trigger('game:guess', { roomCode: CODE, text: 'Le Roi Lion' })
    const leaResult = lea._emitted('game:guess-result').at(-1)
    assert.strictEqual(leaResult.points, 60, 'plafond de l’indice')
    assert.ok(!leaResult.first)

    // Aux autres : qui a trouvé, jamais la réponse
    const found = io._events('game:player-found')
    assert.deepStrictEqual(found.map(f => f.playerId), ['host', 'lea'])
    assert.ok(!JSON.stringify(found).includes('Roi'))
    assert.deepStrictEqual(getRoomState(room).game.foundPlayers.sort(), ['host', 'lea'])
    assert.ok(!JSON.stringify(getRoomState(room)).includes('roi lion'), 'réponses absentes de room:state')

    // Le score ne bouge qu'à la révélation
    assert.strictEqual(room.players[0].score, 0)
    t.mock.timers.tick(8000) // fin du chrono
    const validated = io._events('game:answers-validated').at(-1)
    assert.deepStrictEqual(validated.roundPoints, { host: 114, lea: 60 })
    assert.strictEqual(room.players.find(p => p.id === 'host').score, 114)
    assert.strictEqual(room.players.find(p => p.id === 'lea').score, 60)
  })

  test('un 4e essai est refusé par le serveur', (t) => {
    startRound(t)
    for (let i = 0; i < MAX_ATTEMPTS; i++) paul._trigger('game:guess', { roomCode: CODE, text: `Faux ${i}` })
    const results = paul._emitted('game:guess-result')
    assert.deepStrictEqual(results.map(r => r.attemptsLeft), [2, 1, 0])
    paul._trigger('game:guess', { roomCode: CODE, text: 'Le Roi Lion' })
    const fourth = paul._emitted('game:guess-result').at(-1)
    assert.deepStrictEqual([fourth.ok, fourth.reason], [false, 'NO_ATTEMPT_LEFT'])
  })

  test('champ à deviner : 30 points, essais séparés du titre', (t) => {
    const room = startRound(t)
    paul._trigger('game:guess', { roomCode: CODE, text: 'elton john', field: 'artist' })
    assert.strictEqual(paul._emitted('game:guess-result').at(-1).points, 30)
    t.mock.timers.tick(20000)
    assert.strictEqual(room.players.find(p => p.id === 'paul').score, 30)
  })

  test('tout le monde a fini : la révélation n’attend pas le chrono, et dure 8 s', (t) => {
    startRound(t)
    for (const s of [host, paul, lea]) {
      s._trigger('game:guess', { roomCode: CODE, text: 'Le Roi Lion' })
      s._trigger('game:guess', { roomCode: CODE, text: 'Elton John', field: 'artist' })
    }
    const reveal = io._events('game:reveal')
    assert.strictEqual(reveal.length, 1)
    assert.strictEqual(reveal[0].durationMs, REVEAL_MS)
    assert.strictEqual(REVEAL_MS, 8000)
    t.mock.timers.tick(REVEAL_MS)
    assert.strictEqual(io._events('game:next').length, 1, 'question suivante après 8 s')
  })

  test('révélation : « Suivant » part à la majorité (2 sur 3), ou à la voix de l’hôte', (t) => {
    startRound(t, 20000) // chrono écoulé : révélation
    assert.strictEqual(io._events('game:reveal').length, 1)
    paul._trigger('game:skip-vote', { roomCode: CODE })
    assert.strictEqual(io._events('game:next').length, 0, '1 voix sur 3 ne suffit pas')
    lea._trigger('game:skip-vote', { roomCode: CODE })
    assert.strictEqual(io._events('game:next').length, 1, '2 voix sur 3 suffisent')

    // Question 2 : l'hôte seul décide à la révélation
    for (const s of [host, paul, lea]) s._trigger('game:ready', { roomCode: CODE })
    t.mock.timers.tick(3000 + 20000)
    host._trigger('game:skip-vote', { roomCode: CODE })
    assert.strictEqual(io._events('game:end').length, 1)
  })

  test('pendant la devinette, « Passer » demande toujours tout le monde', (t) => {
    startRound(t)
    host._trigger('game:skip-vote', { roomCode: CODE })
    paul._trigger('game:skip-vote', { roomCode: CODE })
    assert.strictEqual(io._events('game:reveal').length, 0)
    lea._trigger('game:skip-vote', { roomCode: CODE })
    assert.strictEqual(io._events('game:reveal').length, 1)
  })

  test('en règle rapidité, game:answer ne compte plus ; un essai avant le « go » est refusé', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
    host._trigger('game:start', { roomCode: CODE, questions: QUESTIONS, defaultTimeLimit: 20, rules: SPEED })
    host._trigger('game:guess', { roomCode: CODE, text: 'Le Roi Lion' })
    assert.strictEqual(host._emitted('game:guess-result').at(-1).reason, 'NOT_STARTED')
  })

  test('un essai envoyé entre le « go » et le départ du chrono compte, à 0 s', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
    host._trigger('game:start', { roomCode: CODE, questions: QUESTIONS, defaultTimeLimit: 20, rules: SPEED })
    for (const s of [host, paul, lea]) s._trigger('game:ready', { roomCode: CODE })
    t.mock.timers.tick(1)
    const room = roomRepository.get(CODE)
    room.questions = QUESTIONS
    assert.ok(room.game.startedAt > Date.now(), 'go envoyé, chrono pas encore parti')
    paul._trigger('game:guess', { roomCode: CODE, text: QUESTIONS[0].answer })
    const result = paul._emitted('game:guess-result').at(-1)
    assert.strictEqual(result.ok, true)
    assert.strictEqual(result.found, true)
    assert.strictEqual(result.atMs, 0)
  })

  test('rechargé en pleine manche : le joueur retrouve ses essais', (t) => {
    startRound(t)
    paul._trigger('game:guess', { roomCode: CODE, text: 'Faux' })
    paul._trigger('game:get-state', { roomCode: CODE })
    const state = paul._emitted('game:guess-state').at(-1)
    assert.strictEqual(state.main.attemptsLeft, 2)
    assert.strictEqual(state.fields.artist.attemptsLeft, 3)
  })
})

describe('Salon : règles annoncées (A-06) et test du son (A-14)', () => {
  test.afterEach(() => roomRepository.rooms.clear())

  test('l’hôte règle le salon, les invités le lisent ; un invité ne peut pas', () => {
    roomRepository.rooms.clear()
    const io = createMockIO()
    const host = createMockSocket('s-host')
    const guest = createMockSocket('s-guest')
    const room = createRoom('LOBBY1', 'host', 's-host', 'Hugo', ['pop'], 20)
    addPlayer(room, 'guest', 's-guest', 'Léa')
    roomRepository.create(room)
    for (const s of [host, guest]) setupRoomHandlers(s, io)

    host._trigger('room:settings', { roomCode: 'LOBBY1', rules: SPEED, questionCount: 12, categories: ['animes', 'jeux'] })
    const settings = io._events('room:state').at(-1).settings
    assert.deepStrictEqual(settings.rules, { ...SPEED, hints: true, choices: false, survival: false, artists: false, lastPicks: false, attempts: 3, specials: 'never', variants: ['steps', 'image', 'flash', 'tempo'] })
    assert.strictEqual(settings.questionCount, 12)
    assert.deepStrictEqual(settings.categories, ['animes', 'jeux'])

    guest._trigger('room:settings', { roomCode: 'LOBBY1', rules: { mode: 'classic' } })
    assert.strictEqual(guest._emitted('error').at(-1).code, 'UNAUTHORIZED')
    assert.strictEqual(roomRepository.get('LOBBY1').rules.mode, 'speed')

    guest._trigger('room:sound-check', { roomCode: 'LOBBY1' })
    const players = io._events('room:state').at(-1).players
    assert.strictEqual(players.find(p => p.id === 'guest').soundChecked, true)
    assert.strictEqual(players.find(p => p.id === 'host').soundChecked, false)
  })
})
