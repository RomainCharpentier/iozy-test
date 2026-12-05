/**
 * Comptes du jeu : inscription, connexion, session par cookie, profil, frein aux essais,
 * et le compte reconnu par les salons et les soirées. Dossier temporaire, jamais data/.
 */
import { test, describe, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createExpressApp } from '../config/server.js'
import { lookupAccount } from './accountHandlers.js'
import { normalizePseudo, pseudoKeyOf, hashPassword, verifyPassword, sessionTokenFromCookie } from '../domain/account.js'

const saved = process.env.ACCOUNTS_FILE
let dir

async function listen(app) {
  const server = app.listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) }
}

/** Un client qui garde son cookie de session, comme un navigateur */
function client(base) {
  let cookie = ''
  return {
    get cookie() { return cookie },
    async call(method, route, body, { json = true } = {}) {
      const response = await fetch(base + route, {
        method,
        headers: { ...(json ? { 'Content-Type': 'application/json' } : { 'Content-Type': 'text/plain' }), ...(cookie ? { cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const setCookie = response.headers.get('set-cookie')
      if (setCookie) {
        const [pair] = setCookie.split(';')
        cookie = pair.endsWith('=') ? '' : pair
      }
      const text = await response.text()
      return { status: response.status, body: text ? JSON.parse(text) : null, setCookie }
    },
  }
}

describe('Comptes du jeu', () => {
  let app
  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-accounts-'))
  })
  after(async () => {
    if (saved === undefined) delete process.env.ACCOUNTS_FILE
    else process.env.ACCOUNTS_FILE = saved
    await fs.rm(dir, { recursive: true, force: true })
  })
  afterEach(() => app.close())
  beforeEach(async (t) => {
    process.env.ACCOUNTS_FILE = path.join(dir, `${t.name.replace(/\W+/g, '-').slice(0, 40)}.json`)
    app = await listen(createExpressApp({ basePath: '/test' }))
  })

  test('pseudo : normalisé, unicité sans casse ni accents ; mot de passe : empreinte scrypt', async () => {
    assert.strictEqual(normalizePseudo('  Léa   Mio '), 'Léa Mio')
    assert.strictEqual(normalizePseudo('a'), null)
    assert.strictEqual(normalizePseudo('x'.repeat(21)), null)
    assert.strictEqual(normalizePseudo('<script>'), null)
    assert.strictEqual(pseudoKeyOf('Léa'), pseudoKeyOf('LEA'))
    const hash = await hashPassword('motdepasse1')
    assert.ok(hash.startsWith('scrypt$') && !hash.includes('motdepasse1'))
    assert.ok(await verifyPassword('motdepasse1', hash))
    assert.ok(!(await verifyPassword('motdepasse2', hash)))
    assert.strictEqual(sessionTokenFromCookie('a=1; iozytest_session=court'), null)
  })

  test('inscription, session, profil, déconnexion, reconnexion', async () => {
    const me = client(app.url)
    assert.deepStrictEqual((await me.call('GET', '/test/api/account/me')).body, { account: null })

    const created = await me.call('POST', '/test/api/account/signup', { pseudo: 'Léa', password: 'motdepasse1', avatar: '🎸' })
    assert.strictEqual(created.status, 201)
    const { look: newLook, ...publicAccount } = created.body.account
    assert.deepStrictEqual({ ...publicAccount, createdAt: 'x' }, { pseudo: 'Léa', avatar: '🎸', createdAt: 'x', level: 1 })
    // Un nouveau compte a déjà un personnage (tiré de son id), sans fond ni cadre
    assert.deepStrictEqual([newLook.bg, newLook.frame, typeof newLook.character.hair], ['aucun', 'aucun', 'string'])
    assert.match(created.setCookie, /^iozytest_session=[\w-]{43}; Max-Age=2592000; Path=\/test; HttpOnly; SameSite=Lax$/)
    assert.strictEqual((await me.call('GET', '/test/api/account/me')).body.account.pseudo, 'Léa')

    // Pseudo déjà pris (casse et accents ignorés)
    const other = client(app.url)
    const taken = await other.call('POST', '/test/api/account/signup', { pseudo: 'LEA', password: 'motdepasse1' })
    assert.deepStrictEqual([taken.status, taken.body.field], [409, 'pseudo'])
    assert.strictEqual((await other.call('POST', '/test/api/account/signup', { pseudo: 'Paul', password: 'court' })).body.field, 'password')

    // Profil
    const renamed = await me.call('PATCH', '/test/api/account/me', { pseudo: 'Léa B', avatar: '🎧' })
    assert.deepStrictEqual([renamed.body.account.pseudo, renamed.body.account.avatar], ['Léa B', '🎧'])
    assert.strictEqual((await me.call('PATCH', '/test/api/account/me', { avatar: 'x'.repeat(40) })).status, 400)

    // Le fichier ne garde ni mot de passe ni jeton en clair
    const file = await fs.readFile(process.env.ACCOUNTS_FILE, 'utf8')
    assert.ok(!file.includes('motdepasse1'))
    assert.ok(!file.includes(me.cookie.split('=')[1]))

    // Le compte est reconnu par les salons et les soirées (même cookie)
    const found = await lookupAccount(me.cookie)
    assert.ok(found && typeof found.id === 'string')

    assert.strictEqual((await me.call('POST', '/test/api/account/logout', {})).status, 204)
    assert.deepStrictEqual((await me.call('GET', '/test/api/account/me')).body, { account: null })
    assert.strictEqual((await me.call('PATCH', '/test/api/account/me', { avatar: '🎧' })).status, 401)

    const wrong = await me.call('POST', '/test/api/account/login', { pseudo: 'lea b', password: 'mauvais12' })
    assert.deepStrictEqual([wrong.status, wrong.body.error], [401, 'Pseudo ou mot de passe incorrect.'])
    const unknown = await me.call('POST', '/test/api/account/login', { pseudo: 'Personne', password: 'motdepasse1' })
    assert.deepStrictEqual([unknown.status, unknown.body.error], [401, 'Pseudo ou mot de passe incorrect.'])
    const back = await me.call('POST', '/test/api/account/login', { pseudo: 'lea b', password: 'motdepasse1' })
    assert.deepStrictEqual([back.status, back.body.account.pseudo], [200, 'Léa B'])
  })

  test('écritures en JSON seulement ; trop d’échecs → 429', async () => {
    const me = client(app.url)
    assert.strictEqual((await me.call('POST', '/test/api/account/signup', { pseudo: 'Max', password: 'motdepasse1' }, { json: false })).status, 415)
    for (let i = 0; i < 10; i++) {
      assert.strictEqual((await me.call('POST', '/test/api/account/login', { pseudo: 'Max', password: `faux${i}xxxx` })).status, 401)
    }
    const blocked = await me.call('POST', '/test/api/account/login', { pseudo: 'Max', password: 'motdepasse1' })
    assert.deepStrictEqual([blocked.status, blocked.body.error], [429, 'Trop d’essais. Réessaie dans quelques minutes.'])
  })

  test('cookie inconnu : pas de compte, et il est retiré', async () => {
    const response = await fetch(`${app.url}/test/api/account/me`, { headers: { cookie: `iozytest_session=${'A'.repeat(43)}` } })
    assert.deepStrictEqual(await response.json(), { account: null })
    assert.match(response.headers.get('set-cookie'), /^iozytest_session=; Max-Age=0/)
    assert.strictEqual(await lookupAccount(`iozytest_session=${'A'.repeat(43)}`), null)
    assert.strictEqual(await lookupAccount(undefined), null)
  })
})
