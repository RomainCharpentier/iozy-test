/**
 * Phase 6, F-05 : la pause. Écran perdu en pleine partie → pause immédiate ;
 * pause et reprise par l'hôte, temps restant conservé, temps de pause non compté.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, pairScreen, startGame, sleep, CLASSIC, SPEED } from './socketTestKit.mjs'

describe('Pause (F-05)', () => {
  let server

  before(async () => { server = await startServer() })
  after(async () => { await server.close() })
  beforeEach(() => {
    for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
    server.roomRepository.rooms.clear()
    server.screenRepository.clear()
  })

  /** Salon hôte + Paul (+ écran), partie lancée, devinette en cours */
  async function playing({ withScreen = false, rules } = {}) {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    const tv = withScreen ? await server.connect() : null
    if (tv) await pairScreen(host, tv, roomCode)
    await startGame(host, roomCode, rules)
    for (const client of [host, paul, tv].filter(Boolean)) client.emit('game:ready', { roomCode })
    const go = await host.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    return { host, paul, tv, roomCode }
  }

  test('écran coupé en pleine partie : game:paused « screen-lost » immédiat', async () => {
    const { host, paul, tv, roomCode } = await playing({ withScreen: true })
    const cutAt = Date.now()
    tv.close()
    const paused = await paul.waitFor('game:paused')
    assert.ok(Date.now() - cutAt < 3000, 'en moins de 3 s')
    assert.strictEqual(paused.reason, 'screen-lost')
    assert.strictEqual(paused.questionIndex, 0)
    assert.ok(paused.remainingMs > 8000 && paused.remainingMs <= 10000)

    const state = await host.waitFor('room:state', s => s.pause !== null)
    assert.strictEqual(state.pause.reason, 'screen-lost')
    assert.ok(Number.isFinite(state.pause.since))
    assert.deepStrictEqual(state.screen, { connected: false })
    assert.strictEqual(server.roomRepository.gameTimers.has(roomCode), false, 'minuteur suspendu')
  })

  test('reprise refusée tant que l’écran manque ; unpair puis resume : la partie repart', async () => {
    const { host, tv, roomCode } = await playing({ withScreen: true })
    tv.close()
    await host.waitFor('game:paused')

    host.emit('game:resume', { roomCode })
    const refused = await host.waitFor('error')
    assert.strictEqual(refused.code, 'SCREEN_LOST')
    assert.strictEqual(refused.message, 'L’écran n’est pas revenu : reconnecte-le ou continue sans écran.')

    host.emit('screen:unpair', { roomCode })
    const state = await host.waitFor('room:state', s => s.screen === null && s.phase === 'playing')
    assert.strictEqual(state.pause.reason, 'screen-lost', 'la pause reste jusqu’au resume')

    host.emit('game:resume', { roomCode })
    const resumed = await host.waitFor('game:resumed')
    assert.strictEqual(resumed.questionIndex, 0)
    await host.waitFor('room:state', s => s.pause === null)
    assert.ok(server.roomRepository.gameTimers.has(roomCode), 'minuteur ré-armé')
  })

  test('l’écran qui revient ne relance pas la partie : seul l’hôte reprend', async () => {
    const { host, tv, roomCode } = await playing({ withScreen: true })
    const { screenToken } = tv.received('screen:paired')[0]
    tv.close()
    await host.waitFor('game:paused')

    const tvAgain = await server.connect()
    tvAgain.emit('screen:rejoin', { roomCode, screenToken })
    await tvAgain.waitFor('screen:paired')
    // Resynchronisé, il apprend que la partie est en pause
    await tvAgain.waitFor('game:start')
    assert.strictEqual((await tvAgain.waitFor('game:paused')).reason, 'screen-lost')
    await sleep(100)
    assert.strictEqual(host.received('game:resumed').length, 0)
    assert.ok(server.roomRepository.get(roomCode).pause)

    host.emit('game:resume', { roomCode })
    await tvAgain.waitFor('game:resumed')
  })

  test('pause et reprise par l’hôte : temps restant gardé, essais ignorés, temps de pause non compté', async () => {
    const { host, paul, roomCode } = await playing()

    paul.emit('game:pause', { roomCode })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')

    await sleep(300)
    host.emit('game:pause', { roomCode })
    const paused = await paul.waitFor('game:paused')
    assert.strictEqual(paused.reason, 'host')
    const pausedState = await paul.waitFor('room:state', s => s.pause?.reason === 'host')
    assert.strictEqual(pausedState.game.timeRemainingMs, paused.remainingMs, 'chrono figé dans room:state')

    paul.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    paul.emit('game:skip-vote', { roomCode })
    host.emit('game:next', { roomCode })
    host.emit('game:pause', { roomCode })
    await sleep(800)
    assert.strictEqual(paul.received('game:guess-result').length, 0, 'essai ignoré en pause')
    assert.strictEqual(paul.received('game:skip-vote-updated').length, 0, 'vote ignoré en pause')
    assert.strictEqual(paul.received('game:next').length, 0, 'suivant ignoré en pause')
    assert.strictEqual(paul.received('game:paused').length, 1, 'pas de seconde pause')

    host.emit('game:resume', { roomCode })
    const resumed = await paul.waitFor('game:resumed')
    assert.strictEqual(resumed.remainingMs, paused.remainingMs)
    const sync = await paul.waitFor('game:sync')
    assert.ok(Math.abs(sync.timeRemainingMs - paused.remainingMs) < 100, 'le chrono repart d’où il était')
    assert.strictEqual(sync.startedAt + sync.durationMs - sync.serverTime, sync.timeRemainingMs)

    // Points à la rapidité : les ~800 ms de pause ne comptent pas
    paul.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    const result = await paul.waitFor('game:guess-result')
    assert.strictEqual(result.correct, true)
    assert.ok(result.atMs < 700, `atMs = ${result.atMs} : le temps de pause n’est pas compté`)
  })

  test('le dernier qui cherchait part pendant la pause : révélation dès la reprise', async () => {
    const { host, paul, roomCode } = await playing({ rules: SPEED })
    host.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    host.emit('game:guess', { roomCode, text: 'Elton John', field: 'artist' })
    await sleep(50)
    host.emit('game:pause', { roomCode })
    await host.waitFor('game:paused')
    paul.emit('room:leave', { roomCode })
    await sleep(50)
    host.emit('game:resume', { roomCode })
    await host.waitFor('game:reveal', () => true, 1000)
  })

  test('pause avant le « go » : au resume, le départ repart normalement', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await startGame(host, roomCode)

    host.emit('game:pause', { roomCode })
    const paused = await host.waitFor('game:paused')
    assert.strictEqual(paused.remainingMs, 10000)
    host.emit('game:ready', { roomCode })
    paul.emit('game:ready', { roomCode })
    await sleep(1300)
    assert.strictEqual(host.received('game:go').length, 0, 'pas de départ en pause')

    host.emit('game:resume', { roomCode })
    await host.waitFor('game:resumed')
    const go = await host.waitFor('game:go', () => true, 3000)
    assert.ok(go.goAt >= Date.now() - 1100)
  })

  test('réponse renvoyée après une coupure pour un extrait déjà passé : ignorée', async () => {
    const { paul, roomCode } = await playing({ rules: CLASSIC })
    paul.emit('game:answer', { roomCode, questionIndex: 1, answer: 'Vieille réponse' })
    await sleep(150)
    assert.strictEqual(paul.received('game:answer-stored').length, 0)
    // Même rang, mais l'extrait d'une autre partie (coupé pendant la fin et le « Rejouer »)
    paul.emit('game:answer', { roomCode, questionIndex: 0, extract: 'autre-partie', answer: 'Vieille réponse' })
    await sleep(150)
    assert.strictEqual(paul.received('game:answer-stored').length, 0)
    paul.emit('game:answer', { roomCode, questionIndex: 0, answer: 'Le Roi Lion' })
    await paul.waitFor('game:answer-stored')
  })

  test('rechargement en devinette : chacun retrouve sa réponse, et seulement la sienne', async () => {
    const { host, paul, roomCode } = await playing({ rules: CLASSIC })
    paul.emit('game:answer', { roomCode, answer: 'Le Roi Lion' })
    await paul.waitFor('game:answer-stored')

    paul.emit('game:get-state', { roomCode })
    const mine = await paul.waitFor('game:my-answer')
    const { atMs, ...rest } = mine
    assert.deepStrictEqual(rest, { questionIndex: 0, text: 'Le Roi Lion', fields: {} })
    assert.ok(atMs >= 0 && atMs < 5000, 'quand elle a été donnée : sa valeur en manche par paliers')

    host.emit('game:get-state', { roomCode })
    await host.waitFor('game:sync')
    await sleep(100)
    assert.strictEqual(host.received('game:my-answer').length, 0)
  })

  test('hors du salon, l’état de la partie ne se demande pas', async () => {
    const { roomCode } = await playing({ rules: CLASSIC })
    const stranger = await server.connect()
    stranger.emit('game:get-state', { roomCode })
    await sleep(150)
    assert.deepStrictEqual(stranger.log, [])
  })

  test('pause pendant la révélation : la suivante attend le resume, puis le reste de la révélation', async () => {
    const { host, paul, roomCode } = await playing({ rules: CLASSIC })
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal')
    host.emit('game:pause', { roomCode })
    const paused = await paul.waitFor('game:paused')
    assert.ok(paused.remainingMs > 0 && paused.remainingMs <= 600)

    await sleep(900) // plus que la révélation (600 ms en test)
    assert.strictEqual(paul.received('game:next').length, 0)

    host.emit('game:resume', { roomCode })
    const resumed = await paul.waitFor('game:resumed')
    assert.strictEqual(resumed.remainingMs, paused.remainingMs)
    const sync = await paul.waitFor('game:sync')
    assert.strictEqual(sync.phase, 'reveal')
    assert.strictEqual(sync.revealDurationMs, 600)
    assert.ok(sync.revealRemainingMs <= paused.remainingMs)
    const next = await paul.waitFor('game:next', () => true, 2000)
    assert.strictEqual(next.questionIndex, 1)
  })
})
