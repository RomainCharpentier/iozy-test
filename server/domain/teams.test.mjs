/**
 * Phase 8, N-04 : les équipes (calcul pur). Répartition dans la plus petite équipe,
 * meilleure réponse de l'équipe par extrait (pas la somme), classement à rang de
 * compétition, animateur sans équipe.
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import {
  TEAM_IDS,
  activeTeamIds,
  isValidTeamCount,
  assignTeams,
  bestPerTeam,
  scoreTeamRound,
  teamStandings,
  teamsReady,
  setPlayerTeam,
  publicTeamScores,
  resetTeamScores,
} from './teams.js'
import { createRoom, addPlayer, toPublicPlayer, refreshAnimators, getRoomState, getRoomPreview } from './room.js'
import { startGame, validateAnswers, nextQuestion, storeAnswer } from './game.js'
import { buildGameRecord, applyGameToEvening, toPublicEvening } from './evening.js'

function roomWith(names, teams = 0) {
  const room = createRoom('ABCDEF', `id-${names[0]}`, `s-${names[0]}`, names[0], ['pop'])
  room.teams = teams
  for (const name of names.slice(1)) addPlayer(room, `id-${name}`, `s-${name}`, name)
  assignTeams(room)
  return room
}

const teamOf = (room, name) => room.players.find(p => p.name === name).team

describe('Équipes (N-04) : calcul pur', () => {
  test('ids et nombres acceptés', () => {
    assert.deepStrictEqual(TEAM_IDS, ['rose', 'violet', 'cyan', 'ambre'])
    for (const n of [0, 2, 3, 4]) assert.ok(isValidTeamCount(n))
    for (const n of [1, 5, -2, 2.5, '2', null, undefined]) assert.ok(!isValidTeamCount(n))
    assert.deepStrictEqual(activeTeamIds(0), [])
    assert.deepStrictEqual(activeTeamIds(3), ['rose', 'violet', 'cyan'])
    assert.deepStrictEqual(activeTeamIds(7), [])
  })

  test('répartition : la plus petite équipe, la première à égalité ; un arrivant aussi', () => {
    const room = roomWith(['A', 'B', 'C', 'D', 'E'], 2)
    assert.deepStrictEqual(room.players.map(p => p.team), ['rose', 'violet', 'rose', 'violet', 'rose'])
    addPlayer(room, 'id-F', 's-F', 'F')
    assert.strictEqual(teamOf(room, 'F'), 'violet')
    // Un joueur déjà placé ne bouge pas
    setPlayerTeam(room, 'id-B', 'rose')
    assignTeams(room)
    assert.strictEqual(teamOf(room, 'B'), 'rose')
  })

  test('passer à 0 retire les équipes ; réduire de 4 à 2 replace ceux des équipes inactives', () => {
    const room = roomWith(['A', 'B', 'C', 'D'], 4)
    assert.deepStrictEqual(room.players.map(p => p.team), ['rose', 'violet', 'cyan', 'ambre'])
    room.teams = 2
    assignTeams(room)
    assert.deepStrictEqual(room.players.map(p => p.team), ['rose', 'violet', 'rose', 'violet'])
    room.teams = 0
    assignTeams(room)
    assert.ok(room.players.every(p => p.team === null))
    assert.strictEqual(publicTeamScores(room), null)
  })

  test('l’animateur n’a pas d’équipe ; il en retrouve une s’il rejoue', () => {
    const room = roomWith(['Hote', 'B', 'C'], 2)
    room.hostPlays = false
    refreshAnimators(room)
    assert.strictEqual(teamOf(room, 'Hote'), null)
    assert.deepStrictEqual(setPlayerTeam(room, 'id-Hote', 'rose'), { ok: false, reason: 'ANIMATOR' })
    room.hostPlays = true
    refreshAnimators(room)
    assert.ok(['rose', 'violet'].includes(teamOf(room, 'Hote')))
  })

  test('setPlayerTeam : équipe active seulement, refusé en partie', () => {
    const room = roomWith(['A', 'B'], 2)
    assert.deepStrictEqual(setPlayerTeam(room, 'id-A', 'cyan'), { ok: false, reason: 'INVALID_TEAM' })
    assert.deepStrictEqual(setPlayerTeam(room, 'id-Z', 'rose'), { ok: false, reason: 'PLAYER_NOT_FOUND' })
    assert.deepStrictEqual(setPlayerTeam(room, 'id-B', 'rose'), { ok: true })
    room.gameState = 'playing'
    assert.deepStrictEqual(setPlayerTeam(room, 'id-B', 'violet'), { ok: false, reason: 'PLAYING' })
    assert.deepStrictEqual(setPlayerTeam(roomWith(['A']), 'id-A', 'rose'), { ok: false, reason: 'NO_TEAMS' })
  })

  test('meilleure réponse de l’équipe, pas la somme ; cumul', () => {
    const room = roomWith(['A', 'B', 'C', 'D'], 2) // rose : A, C ; violet : B, D
    assert.deepStrictEqual(bestPerTeam(room.players, 2, { 'id-A': 80, 'id-C': 100, 'id-B': 30 }), { rose: 100, violet: 30 })
    resetTeamScores(room)
    assert.deepStrictEqual(scoreTeamRound(room, { 'id-A': 80, 'id-C': 100, 'id-B': 30 }), {
      teamPoints: { rose: 100, violet: 30 },
      teamScores: { rose: 100, violet: 30 },
    })
    assert.deepStrictEqual(scoreTeamRound(room, { 'id-D': 1 }).teamScores, { rose: 100, violet: 31 })
    assert.strictEqual(scoreTeamRound(roomWith(['A', 'B']), { 'id-A': 1 }), null)
  })

  test('classement : rang de compétition, équipes vides absentes, membres par clé', () => {
    const room = roomWith(['A', 'B', 'C'], 3) // rose A, violet B, cyan C
    setPlayerTeam(room, 'id-C', 'rose')
    room.teamScores = { rose: 10, violet: 10, cyan: 99 }
    assert.deepStrictEqual(teamStandings(room), [
      { id: 'rose', score: 10, rank: 1, members: ['id-A', 'id-C'] },
      { id: 'violet', score: 10, rank: 1, members: ['id-B'] },
    ])
    room.teamScores = { rose: 3, violet: 7 }
    assert.deepStrictEqual(teamStandings(room, p => p.name).map(t => [t.id, t.rank, t.members]), [
      ['violet', 1, ['B']],
      ['rose', 2, ['A', 'C']],
    ])
    assert.deepStrictEqual(teamStandings(roomWith(['A', 'B'])), [])
  })

  test('teamsReady : au moins deux équipes avec des joueurs', () => {
    const room = roomWith(['A', 'B'], 2)
    assert.ok(teamsReady(room))
    setPlayerTeam(room, 'id-B', 'rose')
    assert.ok(!teamsReady(room))
    assert.ok(teamsReady(roomWith(['A'])))
  })

  test('vues publiques : team sur le joueur, teams dans les réglages, teamScores', () => {
    const room = roomWith(['A', 'B'], 2)
    assert.strictEqual(toPublicPlayer(room.players[1]).team, 'violet')
    const state = getRoomState(room)
    assert.strictEqual(state.settings.teams, 2)
    assert.deepStrictEqual(state.teamScores, { rose: 0, violet: 0 })
    assert.strictEqual(getRoomPreview(room).settings.teams, 2)
    const solo = getRoomState(roomWith(['A', 'B']))
    assert.strictEqual(solo.settings.teams, 0)
    assert.strictEqual(solo.teamScores, null)
    assert.strictEqual(solo.players[0].team, null)
  })

  test('partie classique : points d’équipe à la validation, remis à zéro au départ, fin et soirée', () => {
    const room = roomWith(['A', 'B', 'C'], 2) // rose : A, C ; violet : B
    room.teamScores = { rose: 50, violet: 50 }
    const questions = [{ id: 'q1', category: 'pop', mediaUrl: 'https://youtu.be/aaaaaaaaaaa', answer: 'Song 2' }]
    startGame(room, questions, 10)
    assert.deepStrictEqual(room.teamScores, { rose: 0, violet: 0 })
    room.game.startedAt = Date.now()
    storeAnswer(room, 's-A', 'Song 2')
    storeAnswer(room, 's-C', 'Song 2')
    storeAnswer(room, 's-B', 'Faux')
    const validated = validateAnswers(room)
    assert.deepStrictEqual(validated.teamPoints, { rose: 1, violet: 0 })
    assert.deepStrictEqual(validated.teamScores, { rose: 1, violet: 0 })
    const end = nextQuestion(room)
    assert.deepStrictEqual(end.teams, [
      { id: 'rose', score: 1, rank: 1, members: ['id-A', 'id-C'] },
      { id: 'violet', score: 0, rank: 2, members: ['id-B'] },
    ])
    const record = buildGameRecord(room, new Date().toISOString())
    const keys = room.eveningParticipantKeys
    assert.deepStrictEqual(record.game.teams, [
      { id: 'rose', score: 1, rank: 1, members: [keys['id-A'], keys['id-C']] },
      { id: 'violet', score: 0, rank: 2, members: [keys['id-B']] },
    ])
    // La fiche publique de la soirée montre les équipes
    const evening = applyGameToEvening(null, { id: 'e1', roomCode: room.code, startedAt: new Date().toISOString(), ...record })
    assert.deepStrictEqual(toPublicEvening(evening).games[0].teams, record.game.teams)
  })

  test('sans équipes : rien de plus dans la validation, la fin ni la soirée', () => {
    const room = roomWith(['A', 'B'])
    startGame(room, [{ id: 'q1', category: 'pop', mediaUrl: 'https://youtu.be/aaaaaaaaaaa', answer: 'X' }], 10)
    room.game.startedAt = Date.now()
    const validated = validateAnswers(room)
    assert.ok(!('teamPoints' in validated) && !('teamScores' in validated))
    assert.deepStrictEqual(nextQuestion(room).teams, [])
    assert.ok(!('teams' in buildGameRecord(room, new Date().toISOString()).game))
  })
})
