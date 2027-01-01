/**
 * Progression (bout en bout) : un joueur connecté à son compte (vrai cookie de session,
 * vrai fichier des comptes en dossier temporaire) finit une partie, reçoit ses gains
 * (`account:progress`) ; son look est diffusé ; le joueur sans compte ne reçoit rien.
 */
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { startServer, sleep, SPEED, QUESTIONS } from './socketTestKit.mjs'
import { flushMemoryWrites } from './eveningRecorder.js'
import { ejectAccount, refreshRoomAccount, setAccountChat, setAccountLookup } from './roomHandlers.js'
import { createAccount, createSession, findAccountById, updateAccount } from '../infrastructure/accountRepository.js'
import { loadEvenings } from '../infrastructure/eveningRepository.js'
import { SESSION_COOKIE } from '../domain/account.js'

const ENV_KEYS = ['ACCOUNTS_FILE', 'EVENINGS_FILE', 'EXTRACT_STATS_FILE']
const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]))
let dir
let server

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-progress-'))
  for (const key of ENV_KEYS) process.env[key] = path.join(dir, `${key.toLowerCase()}.json`)
  setAccountLookup(null) // le vrai : cookie → session → compte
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

async function go(clients) {
  for (const client of clients) client.emit('game:ready', { roomCode: clients.roomCode })
  const signal = await clients[0].waitFor('game:go', () => true, 5000)
  await sleep(Math.max(0, signal.goAt - Date.now()) + 20)
}

describe('Progression en fin de partie', () => {
  test('gains au compte, look diffusé, rien pour l’invité', async () => {
    const account = await createAccount({ pseudo: 'Léa', passwordHash: 'scrypt$x$y', avatar: '🦊' })
    await updateAccount(account.id, { look: { bg: 'rose', frame: 'aucun', title: 'aucun', chibi: { avatar: 'groove', palette: 'lagon' } } })
    const { token } = await createSession(account.id)

    const host = await server.connect()
    const lea = await server.connect({ extraHeaders: { cookie: `${SESSION_COOKIE}=${token}` } })
    host.emit('room:create', { playerId: 'id-Hugo', playerName: 'Hugo', categories: ['pop'] })
    const { roomCode } = await host.waitFor('room:created')
    // 🐙 est à débloquer : le compte ne l'a pas, il garde son avatar à lui
    lea.emit('room:join', { roomCode, playerId: 'id-Lea', playerName: 'Léa', playerAvatar: '🐙' })
    await lea.waitFor('room:joined')
    const withLook = await host.waitFor('room:state', s => s.players.some(p => p.id === 'id-Lea' && p.look))
    const leaPublic = withLook.players.find(p => p.id === 'id-Lea')
    assert.deepStrictEqual(leaPublic.look, {
      bg: 'rose', frame: 'aucun', title: null,
      // Le chibi voyage avec le look
      chibi: { avatar: 'groove', palette: 'lagon' },
    })
    assert.strictEqual(leaPublic.avatar, '🦊')
    assert.ok(Number.isInteger(leaPublic.level) && leaPublic.level >= 1, 'le niveau du compte, pour la mini-carte')
    assert.ok(!JSON.stringify(host.log).includes(account.id), 'jamais l’id du compte')

    // Porté sans quitter le salon (paquet ouvert sur l'écran de fin) : les autres le voient
    await updateAccount(account.id, { look: { bg: 'rose', chibi: { avatar: 'pulsar', palette: 'origin' } } })
    refreshRoomAccount(account.id)
    await host.waitFor('room:state', s => s.players.some(p => p.look?.chibi?.avatar === 'pulsar'))

    const clients = Object.assign([host, lea], { roomCode })
    host.emit('game:start', { roomCode, questions: QUESTIONS, defaultTimeLimit: 10, rules: SPEED })
    await lea.waitFor('game:start')
    await go(clients)
    lea.emit('game:guess', { roomCode, text: 'Le Roi Lion' })
    assert.strictEqual((await lea.waitFor('game:guess-result')).correct, true)
    host.emit('game:reveal-now', { roomCode })
    await lea.waitFor('game:reveal', r => r.questionIndex === 0)
    host.emit('game:next', { roomCode })
    await lea.waitFor('game:next')
    await go(clients)
    host.emit('game:reveal-now', { roomCode })
    await lea.waitFor('game:reveal', r => r.questionIndex === 1)
    host.emit('game:next', { roomCode })
    await lea.waitFor('game:end')

    const gained = await lea.waitFor('account:progress')
    assert.ok(gained.xp >= 20 + 10 + 25, `expérience : ${gained.xp}`)
    const ids = gained.achievements.map(a => a.id)
    for (const id of ['premiere-partie', 'dans-le-mille', 'premiere-victoire']) assert.ok(ids.includes(id), id)
    // un paquet par succès (et par niveau gagné), ouvert ensuite dans le Profil
    assert.ok(gained.packs >= ids.length, `paquets : ${gained.packs}`)

    await flushMemoryWrites()
    const stored = await findAccountById(account.id)
    assert.strictEqual(stored.progress.games, 1)
    assert.strictEqual(stored.progress.wins, 1)
    assert.strictEqual(stored.progress.xp, gained.xp)
    assert.strictEqual(host.received('account:progress').length, 0, 'l’invité ne reçoit rien')
  })
})

test('partie passée sans jouer un extrait : ni expérience, ni soirée enregistrée', async () => {
  const account = await createAccount({ pseudo: 'Vide', passwordHash: 'scrypt$x$y', avatar: '🦊' })
  const { token } = await createSession(account.id)
  const host = await server.connect({ extraHeaders: { cookie: `${SESSION_COOKIE}=${token}` } })
  host.emit('room:create', { playerId: 'id-Vide', playerName: 'Vide', categories: ['pop'] })
  const { roomCode } = await host.waitFor('room:created')
  await host.waitFor('room:state', s => s.players[0].level !== null)
  host.emit('game:start', { roomCode, questions: QUESTIONS.slice(0, 1), defaultTimeLimit: 10, rules: SPEED })
  await host.waitFor('game:start')
  host.emit('game:next', { roomCode })
  const end = await host.waitFor('game:end')
  await flushMemoryWrites()
  assert.strictEqual(end.evening.id, undefined, 'pas de lien vers une fiche absente')
  assert.ok(!(await loadEvenings()).some(e => e.roomCode === roomCode))
  assert.strictEqual(host.received('account:progress').length, 0)
  assert.strictEqual((await findAccountById(account.id)).progress?.games ?? 0, 0)
})

test('compte banni en plein salon : dehors, et il n’entre plus ; chat coupé sur place', async () => {
  const account = await createAccount({ pseudo: 'Tom', passwordHash: 'scrypt$x$y', avatar: '🦊' })
  const { token } = await createSession(account.id)
  const tom = await server.connect({ extraHeaders: { cookie: `${SESSION_COOKIE}=${token}` } })
  const ami = await server.connect()
  tom.emit('room:create', { playerId: 'id-Tom', playerName: 'Tom', categories: ['pop'] })
  const { roomCode } = await tom.waitFor('room:created')
  await tom.waitFor('room:state', s => s.players[0].level !== null)
  ami.emit('room:join', { roomCode, playerId: 'id-Ami', playerName: 'Ami' })
  await ami.waitFor('room:joined')

  setAccountChat(account.id, false)
  tom.emit('game:chat', { roomCode, text: 'coupé' })
  ami.emit('game:chat', { roomCode, text: 'bonjour' })
  await ami.waitFor('game:chat', m => m.text === 'bonjour')
  setAccountChat(account.id, true)
  tom.emit('game:chat', { roomCode, text: 'rendu' })
  await ami.waitFor('game:chat', m => m.text === 'rendu')
  assert.ok(!ami.received('game:chat').some(m => m.text === 'coupé'))

  ejectAccount(account.id)
  assert.strictEqual((await tom.waitFor('room:kicked')).message, 'Ce compte est banni.')
  const left = await ami.waitFor('room:state', s => s.players.length === 1)
  assert.ok(left.players[0].isHost, 'l’hôte passe à celui qui reste')
  tom.emit('room:create', { playerId: 'id-Tom2', playerName: 'Tom', categories: ['pop'] })
  assert.strictEqual((await tom.waitFor('error')).code, 'ACCOUNT_BANNED')
})

test('chat coupé pendant que le compte se relit : la lecture en retard ne le rend pas', async () => {
  const release = []
  setAccountLookup(cookie => cookie.includes('compte=1') ? new Promise(resolve => release.push(() => resolve({ id: 'u-chat' }))) : null)
  try {
    const tom = await server.connect({ extraHeaders: { cookie: 'compte=1' } })
    tom.emit('room:create', { playerId: 'id-TomLent', playerName: 'Tom', categories: ['pop'] })
    const { roomCode } = await tom.waitFor('room:created')
    const player = server.roomRepository.get(roomCode).players[0]
    release[0]()
    await tom.waitFor('room:state', s => s.players[0].level !== null)
    setAccountChat('u-chat', false)
    release[1]()
    await sleep(20)
    assert.strictEqual(player.chatOff, true)
    setAccountChat('u-chat', true)
    assert.strictEqual(player.chatOff, false)
  } finally {
    setAccountLookup(null)
  }
})

test('déconnecté de son compte, le joueur revient au salon sans lui : plus de gain', async () => {
  const account = await createAccount({ pseudo: 'Mia', passwordHash: 'scrypt$x$y', avatar: '🦊' })
  const { token } = await createSession(account.id)
  const before = await server.connect({ extraHeaders: { cookie: `${SESSION_COOKIE}=${token}` } })
  before.emit('room:create', { playerId: 'id-Mia', playerName: 'Mia', categories: ['pop'] })
  const { roomCode, sessionToken } = await before.waitFor('room:created')
  const player = server.roomRepository.get(roomCode).players[0]
  await before.waitFor('room:state', s => s.players[0].level !== null)
  assert.strictEqual(player.accountId, account.id)
  before.close()
  const after = await server.connect({ extraHeaders: { cookie: 'autre=1' } }) // cookie d'une autre app
  after.emit('room:rejoin', { roomCode, playerId: 'id-Mia', sessionToken })
  await after.waitFor('room:rejoined')
  assert.strictEqual(player.accountId, undefined)
  assert.strictEqual(player.accountKey, undefined)
})

test('compte lu en retard pour un ancien onglet : il ne revient pas sur le joueur repris sans compte', async () => {
  const release = []
  setAccountLookup(cookie => cookie.includes('compte=1') ? new Promise(resolve => release.push(() => resolve({ id: 'u-lent' }))) : null)
  try {
    const before = await server.connect({ extraHeaders: { cookie: 'compte=1' } })
    before.emit('room:create', { playerId: 'id-Lou', playerName: 'Lou', categories: ['pop'] })
    const { roomCode, sessionToken } = await before.waitFor('room:created')
    const after = await server.connect({ extraHeaders: { cookie: 'autre=1' } })
    after.emit('room:rejoin', { roomCode, playerId: 'id-Lou', sessionToken })
    await after.waitFor('room:rejoined')
    release.forEach(finish => finish())
    await sleep(20)
    assert.strictEqual(server.roomRepository.get(roomCode).players[0].accountId, undefined)
  } finally {
    setAccountLookup(null)
  }
})

describe('Personnage d’un invité', () => {
  test('sans compte : aucun personnage diffusé (avatar « Invité »), même s’il en envoie un', async () => {
    const host = await server.connect()
    host.emit('room:create', {
      playerId: 'id-Zoe', playerName: 'Zoé', categories: ['pop'],
      playerCharacter: { hair: 'afro', companion: 'slime', headwear: 'couronne' },
    })
    const { roomCode } = await host.waitFor('room:created')
    const state = await host.waitFor('room:state', s => s.players.some(p => p.id === 'id-Zoe'))
    const zoe = state.players.find(p => p.id === 'id-Zoe')
    assert.strictEqual(zoe.look, null)
    assert.strictEqual(zoe.level, null, 'sans compte : pas de niveau')
    host.emit('room:leave', { roomCode })
  })
})
