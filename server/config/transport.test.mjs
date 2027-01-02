import { test, describe, before, after } from 'node:test'
import assert from 'node:assert'
import { createServer } from 'http'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { io as connectClient } from 'socket.io-client'
import { createExpressApp } from './server.js'
import { createSocketServer } from './socket.js'

// Garde-fou des mises à jour de dépendances (express, body-parser, qs,
// path-to-regexp, socket.io, engine.io, ws) : le vrai serveur HTTP et le vrai
// socket démarrent sous le préfixe /test et répondent.
describe('Transport HTTP et socket sous /test', () => {
  const basePath = '/test'
  let httpServer
  let io
  let baseUrl

  before(async () => {
    const app = createExpressApp({ basePath })
    // Route de test : renvoie ce que le serveur a lu (paramètre, chaîne de
    // requête, corps JSON), pour vérifier path-to-regexp, qs et body-parser.
    app.post(`${basePath}/api/echo/:id`, (req, res) => {
      res.json({ id: req.params.id, query: req.query, body: req.body })
    })
    httpServer = createServer(app)
    io = createSocketServer(httpServer, { basePath })
    io.on('connection', (socket) => {
      socket.on('echo', (payload, ack) => ack(payload))
    })
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
    baseUrl = `http://127.0.0.1:${httpServer.address().port}`
  })

  after(async () => {
    await io.close()
  })

  test('la route de santé répond, avec une chaîne de requête', async () => {
    const res = await fetch(`${baseUrl}${basePath}/api/health?a[b]=1&c=2,3`)
    assert.strictEqual(res.status, 200)
    const body = await res.json()
    assert.strictEqual(body.status, 'ok')
    // F-01 : la version (null tant que le rang du commit est inconnu) et le commit
    assert.ok(body.version === null || /^\d+\.\d+\.\d+$/.test(body.version))
    assert.ok(body.commit === null || typeof body.commit === 'string')
  })

  test('une route inconnue répond 404', async () => {
    const res = await fetch(`${baseUrl}${basePath}/api/inconnue/42`)
    assert.strictEqual(res.status, 404)
  })

  test('le paramètre, la chaîne de requête et le JSON envoyé sont lus', async () => {
    const res = await fetch(`${baseUrl}${basePath}/api/echo/42?a[b]=1&c=2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titre: 'Été' }),
    })
    assert.strictEqual(res.status, 200)
    assert.deepStrictEqual(await res.json(), {
      id: '42',
      query: { a: { b: '1' }, c: '2' },
      body: { titre: 'Été' },
    })
  })

  test('un JSON cassé est refusé', async () => {
    const res = await fetch(`${baseUrl}${basePath}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{cassé',
    })
    assert.strictEqual(res.status, 400)
  })

  for (const transport of ['websocket', 'polling']) {
    test(`le socket fait l'aller-retour en ${transport}`, async () => {
      const client = connectClient(baseUrl, {
        path: `${basePath}/socket.io`,
        transports: [transport],
        reconnection: false,
      })
      try {
        await new Promise((resolve, reject) => {
          client.on('connect', resolve)
          client.on('connect_error', reject)
        })
        const reply = await client.timeout(2000).emitWithAck('echo', { titre: 'Été', n: [1, 2] })
        assert.deepStrictEqual(reply, { titre: 'Été', n: [1, 2] })
      } finally {
        client.close()
      }
    })
  }
})

// Avec le front servi (image Docker), une adresse d'API inconnue ne doit pas
// renvoyer la page de l'app : un client croirait à une réponse
describe('Front servi sous /test', () => {
  const basePath = '/test'
  let httpServer
  let baseUrl
  let dir

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-static-'))
    await fs.writeFile(path.join(dir, 'index.html'), '<!doctype html><title>app</title>')
    await fs.mkdir(path.join(dir, 'assets'))
    await fs.writeFile(path.join(dir, 'assets', 'Page-abcd1234.js'), 'export {}')
    await fs.mkdir(path.join(dir, 'avatars'))
    await fs.writeFile(path.join(dir, 'avatars', 'catalogue.json'), '{}')
    httpServer = createServer(createExpressApp({ basePath, staticDir: dir }))
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
    baseUrl = `http://127.0.0.1:${httpServer.address().port}`
  })

  after(async () => {
    await new Promise((resolve) => httpServer.close(resolve))
    await fs.rm(dir, { recursive: true, force: true })
  })

  test('une route de l’app rend index.html, une adresse d’API inconnue un 404 JSON', async () => {
    const page = await fetch(`${baseUrl}${basePath}/editeur`)
    assert.strictEqual(page.status, 200)
    assert.match(await page.text(), /<title>app<\/title>/)

    const { commit } = await (await fetch(`${baseUrl}${basePath}/api/health`)).json()
    const home = await (await fetch(`${baseUrl}${basePath}/`)).text()
    assert.ok(home.includes(`<meta name="iozytest-commit" content="${commit}">`), 'la page porte son commit')

    const missing = await fetch(`${baseUrl}${basePath}/api/packs`)
    assert.strictEqual(missing.status, 404)
    assert.deepStrictEqual(await missing.json(), { error: 'Adresse d’API inconnue.' })
  })

  test('fichiers construits : gardés un an ; disparu, un 404 et pas la page de l’app', async () => {
    const asset = await fetch(`${baseUrl}${basePath}/assets/Page-abcd1234.js`)
    assert.match(asset.headers.get('cache-control'), /max-age=31536000, immutable/)
    const page = await fetch(`${baseUrl}${basePath}/`)
    assert.doesNotMatch(page.headers.get('cache-control'), /immutable/, 'la page se relit toujours')
    const drawing = await fetch(`${baseUrl}${basePath}/avatars/catalogue.json`)
    assert.match(drawing.headers.get('cache-control'), /max-age=0, stale-while-revalidate/, 'montré du cache, relu derrière')
    const gone = await fetch(`${baseUrl}${basePath}/assets/Page-ancienne.js`)
    assert.strictEqual(gone.status, 404)
  })
})
