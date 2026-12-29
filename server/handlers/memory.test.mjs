/**
 * Phase 7 « La mémoire » (bout en bout) : une vraie partie jusqu'à `game:end`, la soirée
 * retrouvée par son appareil, renommée, effacée ; les routes REST ; la difficulté au
 * salon et au tirage. Dossier temporaire : jamais le vrai data/, jamais IozyCore.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { startServer, sleep, SPEED, QUESTIONS } from './socketTestKit.mjs'
import { createExpressApp } from '../config/server.js'
import { createWriteGuard } from '../config/writeGuard.js'
import { createLinkHandlers } from './linkHandlers.js'
import { createEveningHandlers } from './eveningHandlers.js'
import { flushMemoryWrites } from './eveningRecorder.js'
import { setAccountLookup } from './roomHandlers.js'
import { deviceKeyOf, accountKeyOf } from '../domain/identity.js'

const HOST_SECRET = 'appareil-hote-000000001'
const PAUL_SECRET = 'appareil-paul-000000002'
const OTHER_SECRET = 'appareil-inconnu-0000003'
const WRONG = 'Mauvaise Reponse Zorglub'

const ENV_KEYS = ['EVENINGS_FILE', 'EXTRACT_STATS_FILE', 'QUESTIONS_FILE', 'LINK_CHECKS_FILE']
const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]))
let dir

const noFetch = async () => { throw new Error('aucun réseau en test') }

async function listen(app) {
  const server = app.listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) }
}

/** L'app REST, avec un compte Iozy simulé : cookie `compte=<id>` → { id } */
async function withApi(run, { guard = createWriteGuard({ env: {}, fetchImpl: noFetch, log: () => {} }) } = {}) {
  const lookupAccount = async cookie => {
    const match = /compte=([\w-]+)/.exec(cookie || '')
    return match ? { id: match[1] } : null
  }
  const api = await listen(createExpressApp({
    writeGuard: guard,
    linkHandlers: createLinkHandlers({ fetchImpl: noFetch }),
    eveningHandlers: createEveningHandlers({ lookupAccount }),
  }))
  const call = async (method, route, body, headers = {}) => {
    const res = await fetch(`${api.url}/api${route}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null }
  }
  try {
    await run(call)
  } finally {
    await api.close()
  }
}

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-phase7-'))
  process.env.EVENINGS_FILE = path.join(dir, 'evenings.json')
  process.env.EXTRACT_STATS_FILE = path.join(dir, 'extract-stats.json')
  process.env.QUESTIONS_FILE = path.join(dir, 'questions.json')
  process.env.LINK_CHECKS_FILE = path.join(dir, 'link-checks.json')
})

after(async () => {
  setAccountLookup(null)
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  await fs.rm(dir, { recursive: true, force: true })
})

describe('Mémoire (phase 7)', () => {
  let server

  before(async () => { server = await startServer() })
  after(async () => { await server.close() })
  beforeEach(async () => {
    for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
    server.roomRepository.rooms.clear()
    await flushMemoryWrites()
    for (const key of ['EVENINGS_FILE', 'EXTRACT_STATS_FILE']) await fs.rm(process.env[key], { force: true })
  })

  async function hostAndPaul() {
    const host = await server.connect()
    const paul = await server.connect()
    host.emit('room:create', { playerId: 'id-Hugo', playerName: 'Hugo', categories: ['pop'], deviceSecret: HOST_SECRET })
    const { roomCode } = await host.waitFor('room:created')
    paul.emit('room:join', { roomCode, playerId: 'id-Paul', playerName: 'Paul', deviceSecret: PAUL_SECRET })
    await paul.waitFor('room:joined')
    return { host, paul, roomCode }
  }

  async function go(clients, roomCode) {
    for (const client of clients) client.emit('game:ready', { roomCode })
    const signal = await clients[0].waitFor('game:go', () => true, 5000)
    await sleep(Math.max(0, signal.goAt - Date.now()) + 20)
  }

  /** Une partie de deux extraits à la rapidité : Paul se trompe puis trouve le 1er */
  async function playGame(host, paul, roomCode) {
    host.emit('game:start', { roomCode, questions: QUESTIONS, defaultTimeLimit: 10, rules: SPEED })
    await paul.waitFor('game:start')
    await go([host, paul], roomCode)
    paul.emit('game:guess', { roomCode, text: WRONG })
    assert.strictEqual((await paul.waitFor('game:guess-result')).correct, false)
    paul.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    assert.strictEqual((await paul.waitFor('game:guess-result')).correct, true)
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal', r => r.questionIndex === 0)
    host.emit('game:next', { roomCode })
    await paul.waitFor('game:next')
    await go([host, paul], roomCode)
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal', r => r.questionIndex === 1)
    host.emit('game:next', { roomCode })
    return paul.waitFor('game:end', () => true, 3000)
  }

  test('une partie → la soirée de cet appareil, pas d’un autre ; aucune réponse fausse sur disque', async () => {
    const { host, paul, roomCode } = await hostAndPaul()
    const end = await playGame(host, paul, roomCode)
    assert.match(end.evening.id, /^[0-9a-f-]{36}$/)
    const state = await paul.waitFor('room:state', s => s.phase === 'finished')
    assert.strictEqual(state.evening.id, end.evening.id)
    // Jamais les empreintes dans ce que voient les clients
    const seen = JSON.stringify(paul.log)
    assert.ok(!seen.includes(deviceKeyOf(PAUL_SECRET)) && !seen.includes('deviceKey') && !seen.includes(PAUL_SECRET))

    await flushMemoryWrites()
    const onDisk = await fs.readFile(process.env.EVENINGS_FILE, 'utf-8')
    assert.ok(!onDisk.includes(WRONG), 'la réponse fausse n’est nulle part')
    assert.ok(!onDisk.includes(PAUL_SECRET), 'le secret n’est jamais écrit')
    assert.ok(onDisk.includes(deviceKeyOf(PAUL_SECRET)))
    const stats = JSON.parse(await fs.readFile(process.env.EXTRACT_STATS_FILE, 'utf-8'))
    assert.strictEqual(stats.q1.plays, 1)
    assert.strictEqual(stats.q1.players, 2)
    assert.strictEqual(stats.q1.found, 1)
    assert.strictEqual(stats.q1.foundTimed, 1)
    assert.strictEqual(stats.q2.found, 0)
    assert.ok(!JSON.stringify(stats).includes(WRONG))

    await withApi(async call => {
      const mine = await call('POST', '/evenings/mine', { deviceSecret: PAUL_SECRET })
      assert.strictEqual(mine.status, 200)
      assert.strictEqual(mine.body.evenings.length, 1)
      const [summary] = mine.body.evenings
      assert.strictEqual(summary.id, end.evening.id)
      assert.strictEqual(summary.games, 1)
      assert.strictEqual(summary.players, 2)
      assert.deepStrictEqual(summary.winner, { name: 'Paul', avatar: '🎮' })
      const { key, ...me } = summary.me
      assert.ok(key)
      assert.deepStrictEqual(me, { name: 'Paul', rank: 1, won: true })
      assert.match(summary.title, /^Soirée du /)
      assert.strictEqual((await call('POST', '/evenings/mine', { deviceSecret: HOST_SECRET })).body.evenings[0].me.name, 'Hugo')
      assert.deepStrictEqual((await call('POST', '/evenings/mine', { deviceSecret: OTHER_SECRET })).body, { evenings: [] })
      assert.deepStrictEqual((await call('POST', '/evenings/mine', {})).body, { evenings: [] })

      const sheet = await call('GET', `/evenings/${end.evening.id}`)
      assert.strictEqual(sheet.status, 200)
      const text = JSON.stringify(sheet.body)
      for (const secret of ['deviceKey', 'accountKey', 'questionKey', WRONG]) assert.ok(!text.includes(secret), secret)
      assert.deepStrictEqual(sheet.body.standings.map(s => [s.name, s.games]), [['Paul', 1], ['Hugo', 1]])
      const [game] = sheet.body.games
      assert.strictEqual(game.mode, 'speed')
      assert.deepStrictEqual(game.extracts.map(e => e.answer), ['Le Roi Lion', 'Song 2'])
      assert.deepStrictEqual(game.extracts[0].foundBy, [game.ranking[0].participant])
      assert.strictEqual(game.extracts[0].fastest.participant, game.ranking[0].participant)
      assert.strictEqual(game.extracts[1].fastest, null)

      // Renommer : participant seul
      assert.strictEqual((await call('PATCH', `/evenings/${end.evening.id}`, { title: 'Noël', deviceSecret: OTHER_SECRET })).status, 403)
      assert.strictEqual((await call('PATCH', `/evenings/${end.evening.id}`, { title: '  ', deviceSecret: PAUL_SECRET })).status, 400)
      assert.strictEqual((await call('PATCH', '/evenings/inconnue', { title: 'Noël', deviceSecret: PAUL_SECRET })).status, 404)
      const renamed = await call('PATCH', `/evenings/${end.evening.id}`, { title: '  Noël chez Hugo ', deviceSecret: PAUL_SECRET })
      assert.strictEqual(renamed.status, 200)
      assert.strictEqual(renamed.body.title, 'Noël chez Hugo')

      // Effacer mon nom : les scores restent, la soirée ne se retrouve plus
      const erased = await call('POST', '/evenings/erase', { deviceSecret: PAUL_SECRET })
      assert.deepStrictEqual(erased.body, { erased: 1 })
      assert.deepStrictEqual((await call('POST', '/evenings/mine', { deviceSecret: PAUL_SECRET })).body, { evenings: [] })
      const after = (await call('GET', `/evenings/${end.evening.id}`)).body
      assert.deepStrictEqual(after.standings[0], { ...after.standings[0], name: 'Invité', avatar: '🎮' })
      assert.ok(after.standings[0].points > 0)
      const disk = await fs.readFile(process.env.EVENINGS_FILE, 'utf-8')
      assert.ok(!disk.includes(deviceKeyOf(PAUL_SECRET)) && !disk.includes('"Paul"'))
    })
  })

  test('deux parties du même salon : une seule soirée, participants fusionnés', async () => {
    const { host, paul, roomCode } = await hostAndPaul()
    const first = await playGame(host, paul, roomCode)
    const second = await playGame(host, paul, roomCode)
    assert.strictEqual(second.evening.id, first.evening.id)
    await flushMemoryWrites()
    const { evenings } = JSON.parse(await fs.readFile(process.env.EVENINGS_FILE, 'utf-8'))
    assert.strictEqual(evenings.length, 1)
    assert.strictEqual(evenings[0].games.length, 2)
    assert.strictEqual(evenings[0].participants.length, 2)
  })

  test('secret invalide → INVALID_PAYLOAD ; rejoin avec un autre secret met la clé à jour', async () => {
    const host = await server.connect()
    host.emit('room:create', { playerId: 'id-Hugo', playerName: 'Hugo', deviceSecret: 'trop court' })
    assert.strictEqual((await host.waitFor('error')).code, 'INVALID_PAYLOAD')
    const { roomCode } = await (async () => {
      host.emit('room:create', { playerId: 'id-Hugo', playerName: 'Hugo', categories: ['pop'], deviceSecret: HOST_SECRET })
      return host.waitFor('room:created')
    })()
    const paul = await server.connect()
    paul.emit('room:join', { roomCode, playerId: 'id-Paul', playerName: 'Paul', deviceSecret: 'pas valide !!!!!!!!!' })
    assert.strictEqual((await paul.waitFor('error')).code, 'INVALID_PAYLOAD')
    paul.emit('room:join', { roomCode, playerId: 'id-Paul', playerName: 'Paul' })
    const { sessionToken } = await paul.waitFor('room:joined')
    const room = server.roomRepository.get(roomCode)
    assert.strictEqual(room.players[0].deviceKey, deviceKeyOf(HOST_SECRET))
    assert.strictEqual(room.players[1].deviceKey, undefined)
    paul.emit('room:rejoin', { roomCode, playerId: 'id-Paul', sessionToken, deviceSecret: PAUL_SECRET })
    await paul.waitFor('room:rejoined')
    assert.strictEqual(room.players[1].deviceKey, deviceKeyOf(PAUL_SECRET))
    paul.emit('room:rejoin', { roomCode, playerId: 'id-Paul', sessionToken, deviceSecret: OTHER_SECRET })
    await paul.waitFor('room:rejoined')
    assert.strictEqual(room.players[1].deviceKey, deviceKeyOf(OTHER_SECRET))
    const preview = await withPreview(roomCode)
    assert.ok(!JSON.stringify(preview).includes('deviceKey'))
  })

  async function withPreview(roomCode) {
    let preview
    await withApi(async call => { preview = (await call('GET', `/rooms/${roomCode}`)).body })
    return preview
  }

  test('compte Iozy : résolu à la connexion, posé sur le joueur (empreinte seulement)', async () => {
    let release
    setAccountLookup(cookie => new Promise(resolve => { release = () => resolve(/compte=(\w+)/.test(cookie) ? { id: 'u-77' } : null) }))
    try {
      const host = await server.connect({ extraHeaders: { cookie: 'compte=u77' } })
      host.emit('room:create', { playerId: 'id-Hugo', playerName: 'Hugo', categories: ['pop'] })
      const { roomCode } = await host.waitFor('room:created')
      const player = server.roomRepository.get(roomCode).players[0]
      assert.strictEqual(player.accountKey, undefined, 'la création n’attend pas IozyCore')
      release()
      await sleep(20)
      assert.strictEqual(player.accountKey, accountKeyOf('u-77'))
      assert.ok(!JSON.stringify(host.log).includes(accountKeyOf('u-77')))
    } finally {
      setAccountLookup(null)
    }
  })

  test('difficulté : réglage du salon, aperçu, tirage d’abord le niveau voulu', async () => {
    const { host, paul, roomCode } = await hostAndPaul()
    host.emit('room:settings', { roomCode, difficulty: 'hard' })
    assert.strictEqual((await host.waitFor('error')).code, 'INVALID_PAYLOAD')
    host.emit('room:settings', { roomCode, difficulty: 'easy' })
    const state = await paul.waitFor('room:state', s => s.settings.difficulty === 'easy')
    assert.strictEqual(state.settings.difficulty, 'easy')
    assert.strictEqual((await withPreview(roomCode)).settings.difficulty, 'easy')

    // q2 facile (5 sur 5), q1 expert (0 sur 5)
    await fs.writeFile(process.env.EXTRACT_STATS_FILE, JSON.stringify({
      q1: { plays: 1, players: 5, found: 0, foundMsTotal: 0, foundTimed: 0 },
      q2: { plays: 1, players: 5, found: 5, foundMsTotal: 0, foundTimed: 0 },
    }))
    for (let i = 0; i < 3; i++) {
      host.emit('game:start', { roomCode, questions: QUESTIONS, questionCount: 1, rules: SPEED })
      const start = await paul.waitFor('game:start')
      assert.strictEqual(start.currentQuestion.id, 'q2')
    }
    host.emit('game:start', { roomCode, questions: QUESTIONS, questionCount: 1, rules: SPEED, difficulty: 'expert' })
    assert.strictEqual((await paul.waitFor('game:start')).currentQuestion.id, 'q1')
    assert.strictEqual(server.roomRepository.get(roomCode).difficulty, 'expert')
    host.emit('game:start', { roomCode, questions: QUESTIONS, difficulty: 'facile' })
    assert.strictEqual((await host.waitFor('error')).code, 'INVALID_PAYLOAD')

    // Statistiques illisibles : tirage habituel, pas d'échec
    await fs.writeFile(process.env.EXTRACT_STATS_FILE, '{ illisible')
    host.emit('game:start', { roomCode, questions: QUESTIONS, questionCount: 2, rules: SPEED, difficulty: 'easy' })
    assert.strictEqual((await paul.waitFor('game:start')).questions.length, 2)
  })
})

describe('Routes de la mémoire', () => {
  beforeEach(async () => {
    await flushMemoryWrites()
    for (const key of ['EVENINGS_FILE', 'EXTRACT_STATS_FILE']) await fs.rm(process.env[key], { force: true })
  })

  test('corps JSON exigé, secret validé, 404 en français', async () => {
    await withApi(async call => {
      const form = await call('POST', '/evenings/mine', 'deviceSecret=x', { 'content-type': 'application/x-www-form-urlencoded' })
      assert.strictEqual(form.status, 415)
      assert.strictEqual((await call('POST', '/evenings/erase', { deviceSecret: 'court' })).status, 400)
      const missing = await call('GET', '/evenings/00000000-0000-0000-0000-000000000000')
      assert.deepStrictEqual(missing, { status: 404, body: { error: 'Soirée introuvable' } })
      assert.deepStrictEqual((await call('POST', '/evenings/erase', {})).body, { erased: 0 })
    })
  })

  test('compte Iozy : ses soirées, renommage et effacement par le cookie', async () => {
    const { addGameToEvening } = await import('../infrastructure/eveningRepository.js')
    const now = new Date().toISOString()
    await addGameToEvening({
      id: 'ev-compte', roomCode: 'ABCDEF', startedAt: now,
      participants: [{ key: 'k1', name: 'Paul', avatar: '🦊', accountKey: accountKeyOf('u-1') }],
      game: { endedAt: now, mode: 'classic', source: { categories: [] }, questionCount: 1, ranking: [{ participant: 'k1', score: 0, rank: 1 }], extracts: [] },
    })
    await withApi(async call => {
      const cookie = { cookie: 'compte=u-1' }
      const mine = await call('POST', '/evenings/mine', {}, cookie)
      assert.deepStrictEqual(mine.body.evenings.map(e => [e.id, e.winner, e.me.name]), [['ev-compte', null, 'Paul']])
      assert.deepStrictEqual((await call('POST', '/evenings/mine', {}, { cookie: 'compte=u-2' })).body, { evenings: [] })
      assert.strictEqual((await call('PATCH', '/evenings/ev-compte', { title: 'Soirée jeux' }, cookie)).body.title, 'Soirée jeux')
      assert.strictEqual((await call('PATCH', '/evenings/ev-compte', { title: 'Soirée jeux' })).status, 403)
      assert.deepStrictEqual((await call('POST', '/evenings/erase', {}, cookie)).body, { erased: 1 })
    })
  })

  test('GET /api/bank/difficulty : gardé, extraits encore dans la banque seulement', async () => {
    await fs.writeFile(process.env.QUESTIONS_FILE, JSON.stringify({ pop: [{ id: 'q1', category: ['pop'], mediaUrl: 'https://youtu.be/aaaaaaaaaaa', answer: 'A' }] }))
    await fs.writeFile(process.env.EXTRACT_STATS_FILE, JSON.stringify({
      q1: { plays: 5, players: 10, found: 0, foundMsTotal: 0, foundTimed: 0 },
      retiree: { plays: 1, players: 1, found: 1 },
    }))
    await withApi(async call => {
      const res = await call('GET', '/bank/difficulty')
      assert.deepStrictEqual(res.body, { q1: { plays: 5, rate: 0, avgMs: null, label: 'expert', flags: ['introuvable'] } })
    })
    const closed = createWriteGuard({ env: { NODE_ENV: 'production', IOZYCORE_API_URL: 'http://core.test' }, fetchImpl: noFetch })
    await withApi(async call => {
      assert.strictEqual((await call('GET', '/bank/difficulty')).status, 401)
      // Les soirées ne sont jamais gardées par writeGuard
      assert.strictEqual((await call('POST', '/evenings/mine', {})).status, 200)
    }, { guard: closed })
  })
})
