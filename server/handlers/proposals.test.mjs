/**
 * Bibliothèque et sons proposés : qui peut quoi, doublons, plafond, une seule acceptation, banque
 * intacte après un refus. Vrai serveur Express, fichiers en dossier temporaire.
 */
import { test, describe, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createExpressApp } from '../config/server.js'
import { createWriteGuard } from '../config/writeGuard.js'
import { deleteAccount, findAccountByPseudo, updateAccount } from '../infrastructure/accountRepository.js'
import { loadProposals } from '../infrastructure/proposalRepository.js'

const FILES = ['ACCOUNTS_FILE', 'QUESTIONS_FILE', 'CATEGORIES_FILE', 'PROPOSALS_FILE']
const saved = Object.fromEntries(FILES.map(name => [name, process.env[name]]))
const BANK = { films: [{ id: 'f1', category: 'films', type: 'video', mediaUrl: 'https://www.youtube.com/watch?v=skyfall0000', answer: 'Skyfall', hint: 'Bond' }] }
const video = n => `https://youtu.be/${String(n).padStart(11, 'v')}?t=30`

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

describe('Sons proposés', () => {
  let root, dir, server, base, count = 0
  before(async () => { root = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-proposals-')) })
  after(async () => {
    for (const name of FILES) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
    await fs.rm(root, { recursive: true, force: true })
  })
  beforeEach(async () => {
    dir = path.join(root, String(++count))
    await fs.mkdir(dir)
    for (const name of FILES) process.env[name] = path.join(dir, `${name}.json`)
    await fs.writeFile(process.env.QUESTIONS_FILE, JSON.stringify(BANK))
    await fs.writeFile(process.env.CATEGORIES_FILE, JSON.stringify([{ id: 'films', name: 'Films' }, { id: 'chansons', name: 'Chansons' }]))
    const env = { NODE_ENV: 'production', IOZYCORE_API_URL: 'http://core.test' }
    const writeGuard = createWriteGuard({ env, fetchImpl: async () => { throw new Error('injoignable') } })
    server = createExpressApp({ basePath: '', writeGuard }).listen(0)
    await new Promise(resolve => server.once('listening', resolve))
    base = `http://127.0.0.1:${server.address().port}/api`
  })
  afterEach(() => new Promise(resolve => server.close(resolve)))

  async function signup(pseudo, role) {
    const who = client(base)
    assert.strictEqual((await who('POST', '/account/signup', { pseudo, password: 'motdepasse1' })).status, 201)
    if (role) await updateAccount((await findAccountByPseudo(pseudo)).id, { role })
    return who
  }
  const film = (n, answer = `Film ${n}`) => ({ mediaUrl: video(n), answer, category: 'films' })
  const bank = async () => JSON.parse(await fs.readFile(process.env.QUESTIONS_FILE, 'utf-8'))

  test('la bibliothèque est publique ; proposer demande un compte, valider un éditeur', async () => {
    const guest = client(base)
    const library = await guest('GET', '/library')
    assert.strictEqual(library.status, 200)
    assert.deepStrictEqual(library.body.map(w => [w.title, w.sounds[0].video]), [['Skyfall', 'skyfall0000']])
    assert.ok(!('hint' in library.body[0]))
    assert.strictEqual((await guest('POST', '/proposals/mine', film(1))).status, 401)
    assert.strictEqual((await guest('GET', '/proposals/mine')).status, 401)

    const lea = await signup('Léa')
    const { body } = await lea('POST', '/proposals/mine', film(1))
    assert.ok(!('accountId' in body))
    for (const [method, route] of [['GET', '/proposals'], ['POST', `/proposals/${body.id}/accept`], ['POST', `/proposals/${body.id}/refuse`]]) {
      assert.strictEqual((await lea(method, route, method === 'POST' ? {} : undefined)).status, 401, route)
    }
  })

  test('refuse un lien, un thème ou un artiste manquant, un doublon et la onzième en attente', async () => {
    const lea = await signup('Léa')
    const send = async body => { const r = await lea('POST', '/proposals/mine', body); return [r.status, r.body.field] }
    assert.deepStrictEqual(await send({ ...film(1), mediaUrl: 'https://exemple.fr/v' }), [400, 'mediaUrl'])
    assert.deepStrictEqual(await send({ ...film(1), answer: '  ' }), [400, 'answer'])
    assert.deepStrictEqual(await send({ ...film(1), category: 'inconnu' }), [400, 'category'])
    assert.deepStrictEqual(await send({ ...film(1), category: 'chansons' }), [400, 'artist'])
    // La même vidéo sous une autre forme de lien
    assert.deepStrictEqual(await send({ ...film(1), mediaUrl: 'https://youtu.be/skyfall0000?si=x' }), [409, 'mediaUrl'])
    const tom = await signup('Tom')
    const same = await Promise.all([lea('POST', '/proposals/mine', film(1)), tom('POST', '/proposals/mine', film(1))])
    assert.deepStrictEqual(same.map(r => r.status).sort(), [201, 409], 'proposé deux fois au même instant')

    const max = await signup('Max')
    for (let n = 2; n < 12; n += 1) assert.strictEqual((await max('POST', '/proposals/mine', film(n))).status, 201)
    assert.strictEqual((await max('POST', '/proposals/mine', film(12))).status, 409)
    const { body: mine } = await max('GET', '/proposals/mine')
    assert.strictEqual(mine.length, 10)
    assert.strictEqual(mine[0].answer, 'Film 11')
    assert.strictEqual((await lea('DELETE', `/proposals/mine/${mine[0].id}`)).status, 409, 'pas la sienne')
    assert.strictEqual((await max('DELETE', `/proposals/mine/${mine[0].id}`)).status, 204)
    assert.strictEqual((await max('POST', '/proposals/mine', film(12))).status, 201)
  })

  test('deux éditeurs : un seul ajout ; la vidéo reste celle proposée', async () => {
    const lea = await signup('Léa')
    const eva = await signup('Eva', 'editeur')
    await lea('POST', '/proposals/mine', { mediaUrl: video(1), answer: 'Africa', category: 'chansons', artist: 'Toto' })
    const [proposal] = (await eva('GET', '/proposals')).body
    assert.strictEqual(proposal.author.pseudo, 'Léa')
    assert.strictEqual(proposal.artist, 'Toto')
    const question = { category: 'chansons', answer: 'Africa', fields: { artist: 'Toto' }, mediaUrl: 'https://youtu.be/autrevideo0' }
    assert.strictEqual((await eva('POST', `/proposals/${proposal.id}/accept`, { question: { ...question, answer: '' } })).status, 400)
    assert.strictEqual((await eva('GET', '/proposals')).body.length, 1, 'un ajout refusé la laisse en attente')
    const both = await Promise.all([1, 2].map(() => eva('POST', `/proposals/${proposal.id}/accept`, { question })))
    assert.deepStrictEqual(both.map(r => r.status).sort(), [200, 409])
    const { chansons } = await bank()
    assert.deepStrictEqual(chansons.map(q => q.mediaUrl), [`https://www.youtube.com/watch?v=${String(1).padStart(11, 'v')}`])
    assert.strictEqual((await lea('GET', '/proposals/mine')).body[0].status, 'accepted')
    assert.deepStrictEqual((await eva('GET', '/proposals')).body, [])
  })

  test('un refus ne touche pas la banque, l’auteur le voit 30 jours ; un compte supprimé n’empêche rien', async () => {
    const lea = await signup('Léa')
    const eva = await signup('Eva', 'editeur')
    await lea('POST', '/proposals/mine', film(1))
    await lea('POST', '/proposals/mine', film(2))
    const [first] = (await eva('GET', '/proposals')).body
    assert.strictEqual((await eva('POST', `/proposals/${first.id}/refuse`, {})).status, 200)
    assert.deepStrictEqual(await bank(), BANK)
    assert.deepStrictEqual((await lea('GET', '/proposals/mine')).body.map(p => p.status), ['pending', 'refused'])
    const later = Date.now() + 31 * 24 * 60 * 60 * 1000
    assert.deepStrictEqual((await loadProposals(later)).map(p => p.status), ['pending'])

    await deleteAccount((await findAccountByPseudo('Léa')).id)
    const [left] = (await eva('GET', '/proposals')).body
    assert.strictEqual(left.author, null)
    assert.strictEqual((await eva('POST', `/proposals/${left.id}/accept`, { question: { category: 'films', answer: 'Film 2' } })).status, 200)
  })
})
