/**
 * Préférences du compte : thèmes préférés et types de partie enregistrés.
 * Vrai serveur Express, fichier des comptes en dossier temporaire.
 */
import { test, describe, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createExpressApp } from '../config/server.js'
import { normalizePrefs, GAME_TYPES_MAX } from '../domain/prefs.js'

const saved = process.env.ACCOUNTS_FILE
let dir

async function listen(app) {
  const server = app.listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) }
}

function client(base) {
  let cookie = ''
  return async (method, route, body) => {
    const response = await fetch(base + route, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) cookie = setCookie.split(';')[0]
    const text = await response.text()
    return { status: response.status, body: text ? JSON.parse(text) : null }
  }
}

describe('normalizePrefs', () => {
  test('écarte les entrées invalides, les doublons et ce qui sort des bornes', () => {
    const prefs = normalizePrefs({
      favoriteThemes: ['films', 'films', 'chansons:Rock', 42, '', 'a\u0000b'],
      gameTypes: [
        { id: 'soiree-anime', name: '  Soirée   anime ', categories: ['animes-openings', 'animes-openings'], questionCount: 15, timeLimit: 999, teams: 2, rules: { mode: 'speed', attempts: 5 }, hostPlays: 'oui' },
        { id: 'soiree-anime', name: 'Doublon', categories: ['films'] },
        { id: 'vide', name: 'Sans thème', categories: [] },
        { id: 'MAJ', name: 'Mauvais id', categories: ['films'] },
        { id: 'teams', name: 'Équipes', categories: ['films'], teams: 7, questionCount: 0 },
      ],
    })
    assert.deepStrictEqual(prefs.favoriteThemes, ['films', 'chansons:Rock'])
    assert.strictEqual(prefs.gameTypes.length, 2)
    const [first, second] = prefs.gameTypes
    assert.strictEqual(first.name, 'Soirée anime')
    assert.deepStrictEqual(first.categories, ['animes-openings'])
    assert.strictEqual(first.timeLimit, 60)
    assert.strictEqual(first.teams, 2)
    assert.strictEqual(first.rules.mode, 'speed')
    assert.strictEqual(first.rules.attempts, 5)
    assert.strictEqual(first.hostPlays, undefined)
    assert.strictEqual(second.teams, undefined)
    assert.strictEqual(second.questionCount, 10)
  })

  test('garde au plus GAME_TYPES_MAX types', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, categories: ['films'] }))
    assert.strictEqual(normalizePrefs({ gameTypes: many }).gameTypes.length, GAME_TYPES_MAX)
    assert.deepStrictEqual(normalizePrefs(null), { favoriteThemes: [], gameTypes: [] })
  })
})

describe('Préférences du compte', () => {
  let app
  before(async () => { dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-prefs-')) })
  after(async () => {
    if (saved === undefined) delete process.env.ACCOUNTS_FILE
    else process.env.ACCOUNTS_FILE = saved
    await fs.rm(dir, { recursive: true, force: true })
  })
  beforeEach(async (t) => {
    process.env.ACCOUNTS_FILE = path.join(dir, `${t.name.replace(/\W+/g, '-').slice(0, 40)}.json`)
    app = await listen(createExpressApp({ basePath: '' }))
  })
  afterEach(() => app.close())

  test('401 sans session ; enregistrées et relues avec le compte', async () => {
    const lea = client(app.url + '/api')
    assert.strictEqual((await lea('GET', '/account/prefs')).status, 401)
    assert.strictEqual((await lea('PUT', '/account/prefs', { favoriteThemes: ['films'] })).status, 401)
    assert.strictEqual((await lea('POST', '/account/signup', { pseudo: 'Léa', password: 'motdepasse1' })).status, 201)

    assert.deepStrictEqual((await lea('GET', '/account/prefs')).body, { favoriteThemes: [], gameTypes: [] })
    const put = await lea('PUT', '/account/prefs', {
      favoriteThemes: ['films', 'jeux'],
      gameTypes: [{ id: 'g1', name: 'Ciné', categories: ['films'], questionCount: 5, timeLimit: 15 }],
    })
    assert.strictEqual(put.status, 200)
    assert.strictEqual(put.body.gameTypes[0].name, 'Ciné')
    const again = (await lea('GET', '/account/prefs')).body
    assert.deepStrictEqual(again.favoriteThemes, ['films', 'jeux'])
    assert.strictEqual(again.gameTypes[0].timeLimit, 15)
  })
})
