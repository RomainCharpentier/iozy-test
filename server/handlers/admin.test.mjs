/**
 * Comptes admin : toutes les pièces, l'éditeur de la banque ouvert, la gestion des joueurs
 * (lister, renommer, nommer admin, nouveau mot de passe, déconnecter, supprimer), et rien
 * de tout ça pour un joueur. Dossier temporaire, jamais data/ ; mode production pour que
 * la banque ne soit pas ouverte à tous.
 */
import { test, describe, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createExpressApp } from '../config/server.js'
import { createWriteGuard } from '../config/writeGuard.js'
import { adminPseudoKeys, isAdmin } from '../domain/account.js'

const KEYS = ['ACCOUNTS_FILE', 'IOZYTEST_ADMINS']
const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]))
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
    async call(method, route, body) {
      const response = await fetch(base + route, {
        method,
        headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const setCookie = response.headers.get('set-cookie')
      if (setCookie) {
        const [pair] = setCookie.split(';')
        cookie = pair.endsWith('=') ? '' : pair
      }
      const text = await response.text()
      return { status: response.status, body: text ? JSON.parse(text) : null }
    },
  }
}

const PASSWORD = 'motdepasse1'

describe('Comptes admin', () => {
  let app
  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-admin-'))
  })
  after(async () => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    await fs.rm(dir, { recursive: true, force: true })
  })
  afterEach(() => app.close())
  beforeEach(async (t) => {
    process.env.ACCOUNTS_FILE = path.join(dir, `${t.name.replace(/\W+/g, '-').slice(0, 40)}.json`)
    process.env.IOZYTEST_ADMINS = 'Chef'
    const writeGuard = createWriteGuard({ env: { NODE_ENV: 'production' }, fetchImpl: async () => ({ status: 401 }) })
    app = await listen(createExpressApp({ writeGuard }))
  })

  test('les pseudos admin d’office : la variable, « admin » hors production, personne en production', () => {
    assert.deepStrictEqual(adminPseudoKeys({ IOZYTEST_ADMINS: 'Chef, Léa' }), ['chef', 'lea'])
    assert.deepStrictEqual(adminPseudoKeys({}), ['admin'])
    assert.deepStrictEqual(adminPseudoKeys({ NODE_ENV: 'production' }), [])
    assert.ok(isAdmin({ pseudoKey: 'x', role: 'admin' }, {}))
    assert.ok(!isAdmin({ pseudoKey: 'x' }, { NODE_ENV: 'production' }))
  })

  test('l’admin a toutes les pièces et l’éditeur ; un joueur non', async () => {
    const chef = client(app.url)
    const lea = client(app.url)
    assert.strictEqual((await chef.call('POST', '/api/account/signup', { pseudo: 'Chef', password: PASSWORD })).body.account.admin, true)
    assert.strictEqual((await lea.call('POST', '/api/account/signup', { pseudo: 'Léa', password: PASSWORD })).body.account.admin, undefined)

    const progress = (await chef.call('GET', '/api/account/progress')).body
    assert.strictEqual(progress.level, 1, 'le niveau reste le vrai')
    assert.ok(Object.values(progress.character).flat().every(item => item.unlocked))
    assert.ok(['bg', 'frame', 'title'].every(slot => progress.catalog[slot].every(item => item.unlocked)))
    // Une pièce de niveau 11 s'enregistre pour l'admin, pas pour le joueur
    assert.strictEqual((await chef.call('PATCH', '/api/account/me', { look: { character: { headwear: 'cornes' }, frame: 'or' } })).status, 200)
    assert.strictEqual((await lea.call('PATCH', '/api/account/me', { look: { character: { headwear: 'cornes' } } })).status, 400)

    assert.deepStrictEqual((await chef.call('GET', '/api/editor/status')).body, { canEdit: true })
    assert.deepStrictEqual((await lea.call('GET', '/api/editor/status')).body, { canEdit: false })
    assert.strictEqual((await lea.call('GET', '/api/admin/accounts')).status, 403)
    assert.strictEqual((await client(app.url).call('GET', '/api/admin/accounts')).status, 401)
  })

  test('gérer les joueurs : renommer, nommer admin, mot de passe, déconnecter, supprimer', async () => {
    const chef = client(app.url)
    const lea = client(app.url)
    await chef.call('POST', '/api/account/signup', { pseudo: 'Chef', password: PASSWORD })
    await lea.call('POST', '/api/account/signup', { pseudo: 'Léa', password: PASSWORD })

    const { accounts } = (await chef.call('GET', '/api/admin/accounts')).body
    assert.deepStrictEqual(accounts.map(a => [a.pseudo, a.admin, a.adminByEnv, a.sessions]), [['Chef', true, true, 1], ['Léa', false, false, 1]])
    assert.ok(accounts.every(a => !('passwordHash' in a) && !('pseudoKey' in a)))
    const leaId = accounts[1].id
    const chefId = accounts[0].id

    // Renommer, pseudo pris refusé
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { pseudo: 'chef' })).status, 409)
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { pseudo: 'Léa B' })).body.account.pseudo, 'Léa B')
    // Nommer admin, puis lui retirer ; pas soi-même ni l'admin d'office
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { role: 'admin' })).body.account.admin, true)
    assert.deepStrictEqual((await lea.call('GET', '/api/editor/status')).body, { canEdit: true })
    assert.strictEqual((await lea.call('PATCH', `/api/admin/accounts/${chefId}`, { role: 'joueur' })).status, 400)
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${chefId}`, { role: 'joueur' })).status, 400)
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { role: 'joueur' })).body.account.admin, false)
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { role: 'roi' })).status, 400)

    // Éditeur : la banque de sons, mais ni les joueurs ni les pièces de l'admin
    const editor = (await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { role: 'editeur' })).body.account
    assert.deepStrictEqual([editor.role, editor.admin], ['editeur', false])
    assert.deepStrictEqual((await lea.call('GET', '/api/editor/status')).body, { canEdit: true })
    assert.strictEqual((await lea.call('GET', '/api/account/me')).body.account.editor, true)
    assert.strictEqual((await lea.call('GET', '/api/admin/accounts')).status, 403)
    const leaProgress = (await lea.call('GET', '/api/account/progress')).body
    assert.ok(Object.values(leaProgress.character).flat().some(item => !item.unlocked))
    // L'admin est aussi éditeur
    assert.strictEqual((await chef.call('GET', '/api/account/me')).body.account.editor, true)
    assert.strictEqual((await chef.call('PATCH', `/api/admin/accounts/${chefId}`, { role: 'editeur' })).status, 400)
    await chef.call('PATCH', `/api/admin/accounts/${leaId}`, { role: 'joueur' })
    assert.deepStrictEqual((await lea.call('GET', '/api/editor/status')).body, { canEdit: false })

    // Nouveau mot de passe : Léa est déconnectée, l'ancien ne marche plus
    assert.strictEqual((await chef.call('POST', `/api/admin/accounts/${leaId}/password`, { password: 'court' })).status, 400)
    const reset = await chef.call('POST', `/api/admin/accounts/${leaId}/password`, { password: 'nouveaumdp1' })
    assert.strictEqual(reset.body.account.sessions, 0)
    assert.strictEqual((await lea.call('GET', '/api/account/me')).body.account, null)
    assert.strictEqual((await lea.call('POST', '/api/account/login', { pseudo: 'Léa B', password: PASSWORD })).status, 401)
    assert.strictEqual((await lea.call('POST', '/api/account/login', { pseudo: 'Léa B', password: 'nouveaumdp1' })).status, 200)

    // Déconnecter partout
    assert.strictEqual((await chef.call('POST', `/api/admin/accounts/${leaId}/logout`)).body.account.sessions, 0)
    assert.strictEqual((await lea.call('GET', '/api/account/me')).body.account, null)

    // Supprimer : pas soi-même ; le compte disparaît
    assert.strictEqual((await chef.call('DELETE', `/api/admin/accounts/${chefId}`)).status, 400)
    assert.strictEqual((await chef.call('DELETE', `/api/admin/accounts/${leaId}`)).status, 204)
    assert.strictEqual((await chef.call('DELETE', `/api/admin/accounts/${leaId}`)).status, 404)
    assert.deepStrictEqual((await chef.call('GET', '/api/admin/accounts')).body.accounts.map(a => a.pseudo), ['Chef'])
  })

  test('un admin d’office qui change de pseudo reste admin', async () => {
    const chef = client(app.url)
    await chef.call('POST', '/api/account/signup', { pseudo: 'Chef', password: PASSWORD })
    const renamed = await chef.call('PATCH', '/api/account/me', { pseudo: 'Grand Chef' })
    assert.strictEqual(renamed.body.account.admin, true)
  })
})
