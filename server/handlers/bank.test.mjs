/**
 * F-02 et A-12 : la banque ne fuit plus. Sans droit d'édition, aucune route
 * ne renvoie une réponse liée à son extrait ; le serveur tire lui-même les
 * extraits d'une partie. Banque temporaire : jamais le vrai data/.
 */
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert'
import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { createExpressApp } from '../config/server.js'
import { createWriteGuard, READ_UNAUTHORIZED_MESSAGE } from '../config/writeGuard.js'
import { setupGameHandlers } from './gameHandlers.js'
import { createRoom, addPlayer } from '../domain/room.js'
import { roomRepository } from '../infrastructure/roomRepository.js'
import { bankSummary, playableQuestions, suggestionsFor, buildPool } from '../domain/bank.js'

const BANK = {
  anime: [
    { id: 'a1', category: ['anime'], mediaUrl: 'https://youtu.be/aaa', answer: 'Naruto' },
    { id: 'a2', category: ['anime', 'musique'], mediaUrl: 'https://youtu.be/bbb', answer: 'Bleach' },
  ],
  musique: [
    { id: 'a2', category: ['anime', 'musique'], mediaUrl: 'https://youtu.be/bbb', answer: 'Bleach' },
    { id: 'm1', category: ['musique'], mediaUrl: 'https://youtu.be/ccc', answer: 'Africa' },
  ],
}

const ANSWERS = ['Naruto', 'Bleach', 'Africa']
const URLS = ['youtu.be/aaa', 'youtu.be/bbb', 'youtu.be/ccc']

let dir
let previousFile

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-bank-'))
  previousFile = process.env.QUESTIONS_FILE
  process.env.QUESTIONS_FILE = path.join(dir, 'questions.json')
  await fs.writeFile(process.env.QUESTIONS_FILE, JSON.stringify(BANK), 'utf-8')
})

after(async () => {
  if (previousFile === undefined) delete process.env.QUESTIONS_FILE
  else process.env.QUESTIONS_FILE = previousFile
  await fs.rm(dir, { recursive: true, force: true })
})

async function listen(app) {
  const server = app.listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) }
}

const prodEnv = { NODE_ENV: 'production', IOZYCORE_API_URL: 'http://core.test' }
const noFetch = async () => { throw new Error('IozyCore injoignable') }

describe('Banque - domaine', () => {
  test('résumé : total distinct, par thème et par combinaison, sans réponse', () => {
    const summary = bankSummary(playableQuestions(BANK))
    assert.strictEqual(summary.total, 3)
    assert.deepStrictEqual(summary.categories, { anime: 2, musique: 2 })
    assert.deepStrictEqual(
      summary.groups.map(g => [g.categories.join('+'), g.count]).sort((a, b) => a[0].localeCompare(b[0])),
      [['anime', 1], ['anime+musique', 1], ['musique', 1]]
    )
    const json = JSON.stringify(summary)
    for (const secret of [...ANSWERS, ...URLS]) assert.ok(!json.includes(secret), secret)
  })

  test('suggestions : réponses des thèmes demandés, triées', () => {
    assert.deepStrictEqual(suggestionsFor(playableQuestions(BANK), ['anime']), ['Bleach', 'Naruto'])
  })

  test('pool : thèmes choisis, chrono du salon, entrée intacte', () => {
    const questions = playableQuestions(BANK)
    const pool = buildPool(questions, ['musique'], 15)
    assert.deepStrictEqual(pool.map(q => q.id).sort(), ['a2', 'm1'])
    assert.ok(pool.every(q => q.timeLimit === 15))
    assert.ok(questions.every(q => q.timeLimit === undefined))
  })
})

describe('Banque - routes REST', () => {
  test('sans droit d\'édition, GET /api/questions est refusé (401)', async () => {
    const guard = createWriteGuard({ env: prodEnv, fetchImpl: noFetch })
    const { url, close } = await listen(createExpressApp({ writeGuard: guard }))
    try {
      const response = await fetch(url + '/api/questions')
      assert.strictEqual(response.status, 401)
      assert.strictEqual((await response.json()).error, READ_UNAUTHORIZED_MESSAGE)
    } finally {
      await close()
    }
  })

  test('avec le jeton d\'administration, GET /api/questions renvoie la banque', async () => {
    const guard = createWriteGuard({ env: { ...prodEnv, IOZYTEST_ADMIN_TOKEN: 'secret' }, fetchImpl: noFetch })
    const { url, close } = await listen(createExpressApp({ writeGuard: guard }))
    try {
      const response = await fetch(url + '/api/questions', { headers: { 'x-iozytest-admin-token': 'secret' } })
      assert.strictEqual(response.status, 200)
      assert.deepStrictEqual(Object.keys(await response.json()).sort(), ['anime', 'musique'])
    } finally {
      await close()
    }
  })

  test('aucune route publique ne lie une réponse à son extrait', async () => {
    const guard = createWriteGuard({ env: prodEnv, fetchImpl: noFetch })
    const { url, close } = await listen(createExpressApp({ writeGuard: guard }))
    try {
      const summary = await (await fetch(url + '/api/bank/summary')).text()
      for (const secret of [...ANSWERS, ...URLS]) assert.ok(!summary.includes(secret), `summary : ${secret}`)

      // Les suggestions donnent des réponses, jamais un lien ni un identifiant
      const suggestions = await (await fetch(url + '/api/bank/suggestions?categories=anime,musique')).json()
      for (const answer of ANSWERS) assert.ok(suggestions.suggestions.includes(answer), answer)
      // Noyées parmi des leurres du même genre (A-03), sans doublon
      assert.ok(suggestions.suggestions.length > 200)
      assert.strictEqual(new Set(suggestions.suggestions).size, suggestions.suggestions.length)
      const text = JSON.stringify(suggestions)
      for (const url of URLS) assert.ok(!text.includes(url), url)
      for (const id of ['a1', 'a2', 'm1']) assert.ok(!text.includes(`"${id}"`), id)
      assert.strictEqual((await fetch(url + '/api/bank/suggestions')).status, 400)
    } finally {
      await close()
    }
  })

  test('GET /api/editor/status dit qui peut éditer (A-12)', async () => {
    const closed = await listen(createExpressApp({ writeGuard: createWriteGuard({ env: prodEnv, fetchImpl: noFetch }) }))
    const open = await listen(createExpressApp({ writeGuard: createWriteGuard({ env: {}, fetchImpl: noFetch, log: () => {} }) }))
    try {
      assert.deepStrictEqual(await (await fetch(closed.url + '/api/editor/status')).json(), { canEdit: false })
      assert.deepStrictEqual(await (await fetch(open.url + '/api/editor/status')).json(), { canEdit: true })
    } finally {
      await closed.close()
      await open.close()
    }
  })
})

describe('Banque - le serveur tire les extraits (game:start sans questions)', () => {
  const ROOM = 'BANK01'

  function createMockSocket(id) {
    const events = {}
    const emitted = []
    return {
      id,
      on(event, handler) { events[event] = handler },
      emit(event, data) { emitted.push({ event, data }) },
      _trigger(event, data) { return events[event]?.(data) },
      _getEmitted() { return emitted },
    }
  }

  function createMockIO() {
    const events = []
    return { to: () => ({ emit: (event, data) => events.push({ event, data }) }), events }
  }

  test.beforeEach(() => {
    roomRepository.rooms.clear()
    const room = createRoom(ROOM, 'host-id', 'socket-host', 'Hôte', ['anime'], 20)
    addPlayer(room, 'p1-id', 'socket-p1', 'Inès')
    roomRepository.rooms.set(ROOM, room)
  })

  test('les thèmes et le nombre suffisent ; les clients ne reçoivent aucune réponse', async () => {
    const io = createMockIO()
    const host = createMockSocket('socket-host')
    setupGameHandlers(host, io)

    await host._trigger('game:start', { roomCode: ROOM, categories: ['musique'], questionCount: 2, defaultTimeLimit: 15 })

    const room = roomRepository.get(ROOM)
    assert.strictEqual(room.gameState, 'playing')
    assert.deepStrictEqual(room.questions.map(q => q.id).sort(), ['a2', 'm1'])
    assert.deepStrictEqual(room.categories, ['musique'])
    assert.strictEqual(room.game.durationMs, 15000)

    const start = io.events.find(e => e.event === 'game:start')
    assert.ok(start, 'game:start diffusé')
    const json = JSON.stringify(start.data)
    for (const answer of ANSWERS) assert.ok(!json.includes(answer), answer)
  })

  test('sans thème choisi, les thèmes du salon servent', async () => {
    const io = createMockIO()
    const host = createMockSocket('socket-host')
    setupGameHandlers(host, io)

    await host._trigger('game:start', { roomCode: ROOM, questionCount: 5 })

    assert.deepStrictEqual(roomRepository.get(ROOM).questions.map(q => q.id).sort(), ['a1', 'a2'])
  })

  test('un thème vide → NO_QUESTIONS, rien ne démarre', async () => {
    const host = createMockSocket('socket-host')
    setupGameHandlers(host, createMockIO())

    await host._trigger('game:start', { roomCode: ROOM, categories: ['films'] })

    assert.ok(host._getEmitted().some(e => e.event === 'error' && e.data.code === 'NO_QUESTIONS'))
    assert.strictEqual(roomRepository.get(ROOM).gameState, 'waiting')
  })

  test('relancer avec d’autres thèmes tire aussi dans la banque', async () => {
    const io = createMockIO()
    const host = createMockSocket('socket-host')
    setupGameHandlers(host, io)
    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'], questionCount: 2 })

    roomRepository.get(ROOM).gameState = 'finished'
    await host._trigger('game:start', { roomCode: ROOM, categories: ['musique'], questionCount: 1 })

    const room = roomRepository.get(ROOM)
    assert.deepStrictEqual(room.categories, ['musique'])
    assert.strictEqual(room.questions.length, 1)
    assert.ok(['a2', 'm1'].includes(room.questions[0].id))
  })
})
