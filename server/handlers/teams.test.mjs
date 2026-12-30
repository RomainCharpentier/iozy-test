/**
 * Phase 8, N-04 (bout en bout) : les équipes au salon (réglage, répartition, choix,
 * reconnexion), le refus d'un lancement déséquilibré, puis une vraie partie à deux
 * équipes jusqu'à `game:end` et la soirée enregistrée. Dossier temporaire : jamais
 * le vrai data/.
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { startServer, createRoom, joinRoom, startGame, sleep, ARTISTS, CLASSIC, SPEED } from './socketTestKit.mjs'
import { flushMemoryWrites } from './eveningRecorder.js'
import { loadEvenings } from '../infrastructure/eveningRepository.js'
import { getRoomPreview } from '../domain/room.js'

const ENV_KEYS = ['EVENINGS_FILE', 'EXTRACT_STATS_FILE']
const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]))
let dir

const teamsOf = state => Object.fromEntries(state.players.map(p => [p.name, p.team]))

describe('Équipes (N-04) : salon et partie', () => {
  let server

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-phase8-'))
    process.env.EVENINGS_FILE = path.join(dir, 'evenings.json')
    process.env.EXTRACT_STATS_FILE = path.join(dir, 'extract-stats.json')
    server = await startServer()
  })
  after(async () => {
    await server.close()
    await flushMemoryWrites()
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    await fs.rm(dir, { recursive: true, force: true })
  })
  beforeEach(() => {
    for (const room of server.roomRepository.getAll()) server.roomRepository.clearGameTimer(room.code)
    server.roomRepository.rooms.clear()
  })

  /** Hugo (hôte) + les joueurs nommés ; renvoie les clients et les jetons de session */
  async function lobby(names) {
    const host = await server.connect()
    const roomCode = await createRoom(host)
    const players = {}
    const tokens = {}
    for (const name of names) {
      players[name] = await server.connect()
      tokens[name] = (await joinRoom(players[name], roomCode, name)).sessionToken
    }
    return { host, roomCode, players, tokens }
  }

  test('réglage, répartition, choix, reconnexion', async () => {
    const { host, roomCode, players, tokens } = await lobby(['Paul', 'Lea', 'Max'])
    const { Paul: paul, Max: max } = players

    // Valeur invalide : ignorée (pas d'erreur, rien ne change)
    host.emit('room:settings', { roomCode, teams: 5 })
    const ignored = await paul.waitFor('room:state', s => s.settings.teams === 0)
    assert.ok(ignored.players.every(p => p.team === null))
    assert.strictEqual(ignored.teamScores, null)

    host.emit('room:settings', { roomCode, teams: 4 })
    let state = await paul.waitFor('room:state', s => s.settings.teams === 4)
    assert.deepStrictEqual(teamsOf(state), { Hugo: 'rose', Paul: 'violet', Lea: 'cyan', Max: 'ambre' })
    assert.deepStrictEqual(state.teamScores, { rose: 0, violet: 0, cyan: 0, ambre: 0 })
    assert.strictEqual(getRoomPreview(server.roomRepository.get(roomCode)).settings.teams, 4)

    // De 4 à 2 : ceux de cyan et ambre rejoignent la plus petite équipe
    host.emit('room:settings', { roomCode, teams: 2 })
    state = await paul.waitFor('room:state', s => s.settings.teams === 2)
    assert.deepStrictEqual(teamsOf(state), { Hugo: 'rose', Paul: 'violet', Lea: 'rose', Max: 'violet' })

    // Un arrivant rejoint la plus petite (égalité : la première)
    const zoe = await server.connect()
    const joined = await joinRoom(zoe, roomCode, 'Zoe')
    assert.strictEqual(joined.room.players.find(p => p.name === 'Zoe').team, 'rose')

    // Choisir son équipe ; seulement une équipe active ; l'hôte place un autre joueur
    max.emit('room:team', { roomCode, team: 'rose' })
    state = await paul.waitFor('room:state', s => s.players.find(p => p.name === 'Max')?.team === 'rose')
    max.emit('room:team', { roomCode, team: 'cyan' })
    assert.strictEqual((await max.waitFor('error')).code, 'TEAM_INVALID')
    max.emit('room:team', { roomCode, team: 'noir' })
    assert.strictEqual((await max.waitFor('error')).code, 'INVALID_PAYLOAD')
    paul.emit('room:team', { roomCode, team: 'violet', playerId: 'id-Lea' })
    assert.strictEqual((await paul.waitFor('error')).code, 'UNAUTHORIZED')
    host.emit('room:team', { roomCode, team: 'violet', playerId: 'id-Max' })
    state = await paul.waitFor('room:state', s => s.players.find(p => p.name === 'Max')?.team === 'violet')

    // Reconnexion : l'équipe reste sur le joueur
    paul.close()
    await host.waitFor('room:state', s => s.players.find(p => p.name === 'Paul')?.connected === false)
    const paulAgain = await server.connect()
    paulAgain.emit('room:rejoin', { roomCode, playerId: 'id-Paul', sessionToken: tokens.Paul })
    const rejoined = await paulAgain.waitFor('room:rejoined')
    assert.strictEqual(rejoined.room.players.find(p => p.name === 'Paul').team, 'violet')

    // Animateur : sans équipe, ne peut pas en choisir ; 0 retire tout
    host.emit('room:settings', { roomCode, hostPlays: false })
    state = await paulAgain.waitFor('room:state', s => s.settings.hostPlays === false)
    assert.strictEqual(state.players.find(p => p.isHost).team, null)
    host.emit('room:team', { roomCode, team: 'rose' })
    assert.strictEqual((await host.waitFor('error')).code, 'ANIMATOR_NO_TEAM')
    host.emit('room:settings', { roomCode, teams: 0 })
    state = await paulAgain.waitFor('room:state', s => s.settings.teams === 0)
    assert.ok(state.players.every(p => p.team === null))
    assert.strictEqual(state.teamScores, null)
  })

  test('lancement refusé sans deux équipes avec des joueurs (TEAMS_UNBALANCED)', async () => {
    const { host, roomCode, players } = await lobby(['Paul'])
    host.emit('room:settings', { roomCode, teams: 2 })
    await players.Paul.waitFor('room:state', s => s.settings.teams === 2)
    players.Paul.emit('room:team', { roomCode, team: 'rose' })
    await host.waitFor('room:state', s => s.players.every(p => p.team === 'rose'))

    host.emit('game:start', { roomCode, questions: [{ id: 'q', category: 'pop', mediaUrl: 'https://youtu.be/ccccccccccc', answer: 'X' }], rules: CLASSIC })
    const error = await host.waitFor('error')
    assert.deepStrictEqual(error, { code: 'TEAMS_UNBALANCED', message: 'Il faut au moins deux équipes avec des joueurs' })
    assert.strictEqual(server.roomRepository.get(roomCode).gameState, 'waiting')
  })

  test('une partie à deux équipes : meilleure réponse par extrait, cumul, fin et soirée', async () => {
    const { host, roomCode, players } = await lobby(['Paul', 'Lea', 'Max'])
    const { Paul: paul, Lea: lea, Max: max } = players
    host.emit('room:settings', { roomCode, teams: 2 })
    const state = await paul.waitFor('room:state', s => s.settings.teams === 2)
    // rose : Hugo, Lea ; violet : Paul, Max
    assert.deepStrictEqual(teamsOf(state), { Hugo: 'rose', Paul: 'violet', Lea: 'rose', Max: 'violet' })

    const started = await startGame(host, roomCode, ARTISTS)
    assert.deepStrictEqual(Object.fromEntries(started.players.map(p => [p.name, p.team])), teamsOf(state))
    const all = [host, paul, lea, max]
    const idOf = name => started.players.find(p => p.name === name).id
    const ids = new Map([[host, idOf('Hugo')], [paul, idOf('Paul')], [lea, idOf('Lea')], [max, idOf('Max')]])
    const go = async index => {
      for (const client of all) client.emit('game:ready', { roomCode })
      const signal = await paul.waitFor('game:go', () => true, 5000)
      await sleep(Math.max(0, signal.goAt - Date.now()) + 20)
      assert.ok(signal, `départ de l’extrait ${index}`)
    }

    // Extrait 1 : Lea titre + artiste (2), Hugo titre (1) → rose 2 (pas 3) ; Paul titre → violet 1
    await go(0)
    const answers = [
      [lea, { answer: 'Le Roi Lion', fields: { artist: 'Elton John' } }],
      [host, { answer: 'Le Roi Lion' }],
      [paul, { answer: 'Lion King' }],
      [max, { answer: 'Zorglub' }],
    ]
    for (const [client, payload] of answers) {
      client.emit('game:answer', { roomCode, ...payload })
      await client.waitFor('game:answer-stored', d => d.playerId === ids.get(client))
    }
    host.emit('game:reveal-now', { roomCode })
    const first = await paul.waitFor('game:answers-validated')
    assert.deepStrictEqual(first.teamPoints, { rose: 2, violet: 1 })
    assert.deepStrictEqual(first.teamScores, { rose: 2, violet: 1 })

    // Extrait 2 : Max seul trouve → violet 1 ; égalité 2-2
    await paul.waitFor('game:next', () => true, 3000)
    await go(1)
    max.emit('game:answer', { roomCode, answer: 'Song 2' })
    await max.waitFor('game:answer-stored', d => d.playerId === ids.get(max))
    host.emit('game:reveal-now', { roomCode })
    const second = await paul.waitFor('game:answers-validated', v => v.questionIndex === 1)
    assert.deepStrictEqual(second.teamPoints, { rose: 0, violet: 1 })
    assert.deepStrictEqual(second.teamScores, { rose: 2, violet: 2 })

    host.emit('game:next', { roomCode })
    const end = await paul.waitFor('game:end', () => true, 3000)
    const finished = await paul.waitFor('room:state', s => s.phase === 'finished')
    assert.deepStrictEqual(finished.teamScores, { rose: 2, violet: 2 })
    assert.deepStrictEqual(end.teams, [
      { id: 'rose', score: 2, rank: 1, members: ['id-Hugo', 'id-Lea'] },
      { id: 'violet', score: 2, rank: 1, members: ['id-Paul', 'id-Max'] },
    ])
    assert.ok(end.players.every(p => typeof p.team === 'string'))

    // Soirée : le classement des équipes, membres en clés de participant
    await flushMemoryWrites()
    const evening = (await loadEvenings()).find(e => e.roomCode === roomCode)
    const [game] = evening.games
    const nameOf = Object.fromEntries(evening.participants.map(p => [p.key, p.name]))
    assert.deepStrictEqual(game.teams.map(t => ({ ...t, members: t.members.map(k => nameOf[k]) })), [
      { id: 'rose', score: 2, rank: 1, members: ['Hugo', 'Lea'] },
      { id: 'violet', score: 2, rank: 1, members: ['Paul', 'Max'] },
    ])

    // « Rejouer » : le cumul repart de zéro ; les équipes ne changent pas en partie
    host.emit('game:restart', { roomCode })
    const replay = await paul.waitFor('room:state', s => s.phase === 'playing' && s.teamScores?.rose === 0)
    assert.deepStrictEqual(replay.teamScores, { rose: 0, violet: 0 })
    paul.emit('room:team', { roomCode, team: 'rose' })
    assert.strictEqual((await paul.waitFor('error')).code, 'GAME_IN_PROGRESS')
  })

  test('règle Rapidité : une équipe marque les points de son plus rapide, pas la somme', async () => {
    const { host, roomCode, players } = await lobby(['Paul', 'Lea', 'Max'])
    const { Paul: paul, Lea: lea, Max: max } = players
    host.emit('room:settings', { roomCode, teams: 2 })
    await paul.waitFor('room:state', s => s.settings.teams === 2)
    // rose : Hugo, Lea ; violet : Paul, Max

    await startGame(host, roomCode, SPEED)
    for (const client of [host, paul, lea, max]) client.emit('game:ready', { roomCode })
    const signal = await paul.waitFor('game:go', () => true, 5000)
    await sleep(Math.max(0, signal.goAt - Date.now()) + 20)

    const guess = async (client, text) => {
      client.emit('game:guess', { roomCode, text })
      return client.waitFor('game:guess-result')
    }
    const leaResult = await guess(lea, 'Le Roi Lion')
    await sleep(400)
    const hugoResult = await guess(host, 'roi lion')
    const paulResult = await guess(paul, 'Lion King')
    const maxResult = await guess(max, 'Zorglub')
    assert.ok(leaResult.correct && hugoResult.correct && paulResult.correct)
    assert.ok(!maxResult.correct)
    assert.ok(leaResult.points > 0 && hugoResult.points > 0 && paulResult.points > 0)

    host.emit('game:reveal-now', { roomCode })
    const validated = await paul.waitFor('game:answers-validated')
    const rose = Math.max(leaResult.points, hugoResult.points)
    assert.deepStrictEqual(validated.teamPoints, { rose, violet: paulResult.points })
    assert.deepStrictEqual(validated.teamScores, { rose, violet: paulResult.points })
    assert.ok(rose < leaResult.points + hugoResult.points, 'pas la somme')
  })
})
