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
import { setAccountLookup } from './roomHandlers.js'
import { createAccount, createSession, findAccountById, updateAccount } from '../infrastructure/accountRepository.js'
import { SESSION_COOKIE } from '../domain/account.js'
import { DEFAULT_CHARACTER } from '../domain/character.js'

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
    await updateAccount(account.id, { look: { bg: 'rose', frame: 'aucun', accessory: 'aucun', title: 'aucun', character: { hair: 'couettes', hairColor: 'blond' } } })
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
      bg: 'rose', frame: 'aucun', accessory: null, title: null,
      // Le personnage 2D voyage avec le look, complété par les pièces par défaut
      character: { ...DEFAULT_CHARACTER, hair: 'couettes', hairColor: 'blond' },
    })
    assert.strictEqual(leaPublic.avatar, '🦊')
    assert.ok(!JSON.stringify(host.log).includes(account.id), 'jamais l’id du compte')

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
    assert.ok(gained.unlocked.some(u => u.slot === 'iris' && u.id === 'amethyste'))

    await flushMemoryWrites()
    const stored = await findAccountById(account.id)
    assert.strictEqual(stored.progress.games, 1)
    assert.strictEqual(stored.progress.wins, 1)
    assert.strictEqual(stored.progress.xp, gained.xp)
    assert.strictEqual(host.received('account:progress').length, 0, 'l’invité ne reçoit rien')
  })
})

describe('Personnage d’un invité', () => {
  test('composé sur l’appareil : diffusé en pièces libres, sans compte', async () => {
    const host = await server.connect()
    host.emit('room:create', {
      playerId: 'id-Zoe', playerName: 'Zoé', categories: ['pop'],
      playerCharacter: { hair: 'afro', companion: 'slime', headwear: 'couronne' },
    })
    const { roomCode } = await host.waitFor('room:created')
    const state = await host.waitFor('room:state', s => s.players.some(p => p.id === 'id-Zoe' && p.look))
    const zoe = state.players.find(p => p.id === 'id-Zoe')
    assert.deepStrictEqual(zoe.look.character, { ...DEFAULT_CHARACTER, hair: 'afro', companion: 'slime' })
    host.emit('room:leave', { roomCode })
  })
})
