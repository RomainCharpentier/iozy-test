/**
 * Phase 6, DR-10 : l'hôte animateur. Il lit la réponse (à lui seul), ne marque pas,
 * n'est ni classé ni compté dans les votes, révèle et passe à la suivante.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import { startServer, createRoom, joinRoom, pairScreen, startGame, sleep, CLASSIC, SPEED } from './socketTestKit.mjs'
import { getRoomPreview } from '../domain/room.js'

describe('Hôte animateur (DR-10)', () => {
  let server

  before(async () => { server = await startServer() })
  after(async () => { await server.close() })
  beforeEach(() => {
    for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
    server.roomRepository.rooms.clear()
    server.screenRepository.clear()
  })

  /** Hôte animateur + Paul + Léa (+ écran) ; partie lancée, devinette en cours */
  async function animated({ rules = SPEED, withScreen = false } = {}) {
    const host = await server.connect()
    const paul = await server.connect()
    const lea = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    await joinRoom(lea, roomCode, 'Lea')
    const tv = withScreen ? await server.connect() : null
    if (tv) await pairScreen(host, tv, roomCode)
    host.emit('room:settings', { roomCode, hostPlays: false })
    await host.waitFor('room:state', s => s.settings.hostPlays === false)
    await startGame(host, roomCode, rules)
    // L'animateur n'a pas besoin d'être prêt
    for (const client of [paul, lea, tv].filter(Boolean)) client.emit('game:ready', { roomCode })
    const go = await paul.waitFor('game:go')
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    return { host, paul, lea, tv, roomCode }
  }

  test('hostPlays : réglage du salon, exposé dans room:state et l’aperçu, refusé s’il n’est pas booléen', async () => {
    const host = await server.connect()
    const paul = await server.connect()
    const roomCode = await createRoom(host)
    await joinRoom(paul, roomCode, 'Paul')
    assert.strictEqual(getRoomPreview(server.roomRepository.get(roomCode)).settings.hostPlays, true)

    host.emit('room:settings', { roomCode, hostPlays: 'non' })
    assert.strictEqual((await host.waitFor('error')).code, 'INVALID_PAYLOAD')

    host.emit('room:settings', { roomCode, hostPlays: false })
    const state = await paul.waitFor('room:state', s => s.settings.hostPlays === false)
    assert.strictEqual(state.players.find(p => p.isHost).isAnimator, true)
    assert.strictEqual(state.players.find(p => !p.isHost).isAnimator, false)
    assert.strictEqual(getRoomPreview(server.roomRepository.get(roomCode)).settings.hostPlays, false)

    paul.emit('room:settings', { roomCode, hostPlays: true })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')
  })

  test('la réponse part à l’animateur seul, au « go » ; personne d’autre ne la voit', async () => {
    const { host, paul, lea, tv } = await animated({ withScreen: true })
    const secret = await host.waitFor('game:animator-answer')
    assert.deepStrictEqual(secret, {
      questionIndex: 0,
      answer: 'Le Roi Lion',
      aliases: ['Lion King', 'LRL'],
      fields: { artist: 'Elton John' },
      guess: ['artist'],
    })
    await sleep(50)
    for (const client of [paul, lea, tv]) {
      assert.strictEqual(client.received('game:animator-answer').length, 0)
      const seen = JSON.stringify(client.log)
      assert.ok(!seen.includes('Le Roi Lion') && !seen.includes('Elton John'), 'aucune fuite avant la révélation')
    }
    const states = JSON.stringify(host.received('room:state'))
    assert.ok(!states.includes('Le Roi Lion'), 'jamais dans room:state')
  })

  test('l’animateur ne joue pas : essais et votes ignorés, ni attendu ni compté', async () => {
    const { host, paul, lea, roomCode } = await animated()

    host.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    host.emit('game:skip-vote', { roomCode })
    await sleep(100)
    assert.strictEqual(host.received('game:guess-result').length, 0)
    assert.strictEqual(paul.received('game:skip-vote-updated').length, 0)

    // « Passer » : unanimité des deux joueurs, sans l'animateur
    paul.emit('game:skip-vote', { roomCode })
    const first = await lea.waitFor('game:skip-vote-updated')
    assert.strictEqual(first.allPlayersVoted, false)
    lea.emit('game:skip-vote', { roomCode })
    const second = await lea.waitFor('game:skip-vote-updated')
    assert.strictEqual(second.allPlayersVoted, true)
    await paul.waitFor('game:reveal')
  })

  test('« tout le monde a fini » ne compte pas l’animateur ; il est hors du classement de fin', async () => {
    const { host, paul, lea, roomCode } = await animated()
    for (const [client, text] of [[paul, 'Le Roi Lion'], [lea, 'Lion King']]) {
      client.emit('game:guess', { roomCode, text })
      assert.strictEqual((await client.waitFor('game:guess-result')).correct, true)
      client.emit('game:guess', { roomCode, text: 'Elton John', field: 'artist' })
      await client.waitFor('game:guess-result')
    }
    await paul.waitFor('game:reveal')

    // Question 2 (après la révélation) : l'animateur révèle puis passe à la suite
    await paul.waitFor('game:next', () => true, 2000)
    for (const client of [paul, lea]) client.emit('game:ready', { roomCode })
    const go = await paul.waitFor('game:go', () => true, 5000)
    await sleep(Math.max(0, go.goAt - Date.now()) + 20)
    assert.strictEqual((await host.waitFor('game:animator-answer', a => a.questionIndex === 1)).answer, 'Song 2')
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal', r => r.questionIndex === 1)
    host.emit('game:next', { roomCode })

    const end = await paul.waitFor('game:end', () => true, 2000)
    assert.deepStrictEqual(end.players.map(p => p.name).sort(), ['Lea', 'Paul'])
    assert.ok(end.evening.players.every(p => p.name !== 'Hugo'), 'pas dans la soirée')
    for (const round of end.recap.rounds) {
      assert.ok(!('id-Hugo' in round.scores), 'pas dans le récap')
    }
  })

  test('reveal-now (hôte seul) : même chemin que la fin du chrono', async () => {
    const { host, paul, lea, roomCode } = await animated({ rules: CLASSIC })
    paul.emit('game:answer', { roomCode, answer: 'Le Roi Lion' })
    await paul.waitFor('game:answer-stored')
    // Toute la salle voit qui a répondu, jamais quoi
    assert.deepStrictEqual(await host.waitFor('game:answer-stored'), { playerId: 'id-Paul', answered: true })
    assert.deepStrictEqual(await lea.waitFor('game:answer-stored'), { playerId: 'id-Paul', answered: true })

    paul.emit('game:reveal-now', { roomCode })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')

    host.emit('game:reveal-now', { roomCode })
    const validated = await paul.waitFor('game:answers-validated')
    assert.deepStrictEqual(validated.correctPlayers, ['id-Paul'])
    const reveal = await paul.waitFor('game:reveal')
    assert.strictEqual(reveal.correctAnswer, 'Le Roi Lion')
  })

  test('game:next en règle classique pendant la révélation : extrait suivant tout de suite', async () => {
    const { host, paul, roomCode } = await animated({ rules: CLASSIC })
    host.emit('game:reveal-now', { roomCode })
    await paul.waitFor('game:reveal')
    host.emit('game:next', { roomCode })
    const next = await paul.waitFor('game:next', () => true, 300)
    assert.strictEqual(next.questionIndex, 1)
  })

  test('l’animateur qui se reconnecte retrouve la réponse', async () => {
    const { host, roomCode } = await animated()
    await host.waitFor('game:animator-answer')
    const { sessionToken } = host.received('room:created')[0]
    host.close()
    await sleep(50)

    const back = await server.connect()
    back.emit('room:rejoin', { roomCode, playerId: 'id-Hugo', sessionToken })
    await back.waitFor('room:rejoined')
    const secret = await back.waitFor('game:animator-answer')
    assert.strictEqual(secret.answer, 'Le Roi Lion')
  })
})
