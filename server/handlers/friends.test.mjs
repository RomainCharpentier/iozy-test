/**
 * Amis : ajout par pseudo, demande tant que l'autre n'a pas ajouté en retour, salon visible
 * entre amis seulement. Vrai serveur Express, fichier des comptes en dossier temporaire.
 */
import { test, describe, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createExpressApp } from '../config/server.js'
import { roomRepository } from '../infrastructure/roomRepository.js'
import { createRoom, addPlayer } from '../domain/room.js'
import { findAccountByPseudo } from '../infrastructure/accountRepository.js'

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

describe('Amis', () => {
  let app
  before(async () => { dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-friends-')) })
  after(async () => {
    if (saved === undefined) delete process.env.ACCOUNTS_FILE
    else process.env.ACCOUNTS_FILE = saved
    await fs.rm(dir, { recursive: true, force: true })
  })
  beforeEach(async (t) => {
    process.env.ACCOUNTS_FILE = path.join(dir, `${t.name.replace(/\W+/g, '-').slice(0, 40)}.json`)
    roomRepository.rooms.clear()
    app = await listen(createExpressApp({ basePath: '' }))
  })
  afterEach(() => { roomRepository.rooms.clear(); return app.close() })

  test('relire ses amis (toutes les 10 s sur l’accueil) ne lit le fichier des comptes qu’une fois', async (t) => {
    const lea = client(app.url + '/api')
    await lea('POST', '/account/signup', { pseudo: 'Léa', password: 'motdepasse1' })
    const read = t.mock.method(fs, 'readFile')
    assert.strictEqual((await lea('GET', '/account/friends')).status, 200)
    assert.strictEqual(read.mock.calls.filter(c => String(c.arguments[0]) === process.env.ACCOUNTS_FILE).length, 1)
  })

  test('une demande devient une amitié quand l’autre ajoute en retour ; le salon ne se voit qu’entre amis', async () => {
    const lea = client(app.url + '/api')
    const tom = client(app.url + '/api')
    assert.strictEqual((await lea('POST', '/account/signup', { pseudo: 'Léa', password: 'motdepasse1' })).status, 201)
    assert.strictEqual((await tom('POST', '/account/signup', { pseudo: 'Tom', password: 'motdepasse1' })).status, 201)

    assert.strictEqual((await lea('GET', '/account/friends')).body.friends.length, 0)
    assert.strictEqual((await lea('POST', '/account/friends', { pseudo: 'personne' })).status, 404)
    assert.strictEqual((await lea('POST', '/account/friends', { pseudo: 'lea' })).status, 400)

    // Tom joue dans un salon privé
    const tomId = (await findAccountByPseudo('Tom')).id
    const room = createRoom('ABCDEF', 'p1', 's1', 'Tom', ['chansons'])
    room.players[0].accountId = tomId
    roomRepository.rooms.set(room.code, room)

    let view = (await lea('POST', '/account/friends', { pseudo: 'TOM' })).body
    assert.deepStrictEqual(view.friends.map(f => [f.pseudo, f.mutual, f.room]), [['Tom', false, null]])
    assert.deepStrictEqual((await tom('GET', '/account/friends')).body.requests.map(r => r.pseudo), ['Léa'])

    await tom('POST', '/account/friends', { pseudo: 'Léa' })
    view = (await lea('GET', '/account/friends')).body
    assert.strictEqual(view.friends[0].mutual, true)
    assert.strictEqual(view.friends[0].room.code, 'ABCDEF')
    assert.ok(!('id' in view.friends[0]), 'jamais un identifiant')

    view = (await lea('DELETE', '/account/friends/Tom')).body
    assert.strictEqual(view.friends.length, 0)
    assert.strictEqual(view.requests.length, 0, 'retiré, il ne revient pas en demande')
    assert.strictEqual((await tom('GET', '/account/friends')).body.friends.length, 0)
    assert.strictEqual((await client(app.url + '/api')('GET', '/account/friends')).status, 401)
  })

  test('refuser une demande la retire des deux côtés ; elle peut être refaite', async () => {
    const lea = client(app.url + '/api')
    const tom = client(app.url + '/api')
    await lea('POST', '/account/signup', { pseudo: 'Léa', password: 'motdepasse1' })
    await tom('POST', '/account/signup', { pseudo: 'Tom', password: 'motdepasse1' })
    await lea('POST', '/account/friends', { pseudo: 'Tom' })
    assert.deepStrictEqual((await tom('DELETE', '/account/friends/Léa')).body, { friends: [], requests: [] })
    assert.strictEqual((await lea('GET', '/account/friends')).body.friends.length, 0)
    const again = (await lea('POST', '/account/friends', { pseudo: 'Tom' })).body
    assert.deepStrictEqual(again.friends.map(f => f.mutual), [false])
  })

  test('inviter : l’ami le voit quand l’invitant est dans un salon ; réservé aux amis réciproques', async () => {
    const lea = client(app.url + '/api')
    const tom = client(app.url + '/api')
    await lea('POST', '/account/signup', { pseudo: 'Léa', password: 'motdepasse1' })
    await tom('POST', '/account/signup', { pseudo: 'Tom', password: 'motdepasse1' })
    await lea('POST', '/account/friends', { pseudo: 'Tom' })
    assert.strictEqual((await lea('POST', '/account/friends/Tom/invite')).status, 404, 'pas encore réciproque')
    await tom('POST', '/account/friends', { pseudo: 'Léa' })
    assert.strictEqual((await client(app.url + '/api')('POST', '/account/friends/Tom/invite')).status, 401)

    const room = createRoom('ABCDEF', 'p1', 's1', 'Léa', ['chansons'])
    room.players[0].accountId = (await findAccountByPseudo('Léa')).id
    roomRepository.rooms.set(room.code, room)
    const invited = async () => (await tom('GET', '/account/friends')).body.friends[0].invited
    assert.strictEqual(await invited(), false)
    assert.strictEqual((await lea('POST', '/account/friends/Tom/invite')).status, 204)
    assert.strictEqual(await invited(), true)
    const tomId = (await findAccountByPseudo('Tom')).id
    room.players.push({ id: 'p2', name: 'Tom', accountId: tomId, connected: true })
    assert.strictEqual(await invited(), false, 'déjà dans ce salon')
    room.players.pop()
    roomRepository.rooms.clear()
    assert.strictEqual(await invited(), false, 'l’invitant est parti')
  })
})
