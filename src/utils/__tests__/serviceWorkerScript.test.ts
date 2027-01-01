import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Le worker lui-même (public/sw.js), chargé avec un `self` et un `caches`
// factices : on exerce ses décisions, pas le navigateur.
const script = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8')

type Handler = (event: Record<string, unknown>) => void

function fakeCaches(existing: string[], entries: string[] = []) {
  const opened: string[] = []
  const precached: string[][] = []
  const deleted: string[] = []
  const forgotten: string[] = []
  const cache = {
    addAll: async (urls: string[]) => {
      precached.push(urls)
    },
    match: async () => undefined,
    put: async () => undefined,
    keys: async () => entries.map((url) => ({ url })),
    delete: async ({ url }: { url: string }) => {
      forgotten.push(url)
      return true
    },
  }
  const api = {
    open: async (name: string) => {
      opened.push(name)
      return cache
    },
    keys: async () => existing,
    delete: async (name: string) => {
      deleted.push(name)
      return true
    },
  }
  return { api, opened, precached, deleted, forgotten }
}

function loadWorker(
  caches: ReturnType<typeof fakeCaches>['api'],
  scriptUrl = 'http://localhost:8081/test/sw.js'
) {
  const handlers: Record<string, Handler> = {}
  const self = {
    location: { href: scriptUrl, origin: new URL(scriptUrl).origin },
    addEventListener: (type: string, handler: Handler) => {
      handlers[type] = handler
    },
    skipWaiting: () => undefined,
    clients: { claim: () => undefined },
  }
  const silent = { log: () => undefined, warn: () => undefined, error: () => undefined }
  // Un réseau muet : ce que le worker sert passe par là, le vrai fetch de
  // Node refuserait nos fausses requêtes (rejet non géré, vu en CI).
  const network = async () => ({ ok: false })
  new Function('self', 'caches', 'console', 'fetch', script)(self, caches, silent, network)
  return handlers
}

async function fire(handler: Handler) {
  let pending: Promise<unknown> = Promise.resolve()
  handler({ waitUntil: (promise) => void (pending = promise) })
  await pending
}

describe('public/sw.js', () => {
  afterEach(() => vi.useRealTimers())

  it('précache la coquille sous le préfixe où le script est servi', async () => {
    const caches = fakeCaches([])
    await fire(loadWorker(caches.api).install)
    expect(caches.precached).toEqual([['/test/', '/test/index.html', '/test/offline.html']])
  })

  it("purge à l'activation tout cache qui n'est pas le sien, et garde les siens", async () => {
    const caches = fakeCaches([
      'blindtest-20261017',
      'iozyplay-v1',
      'iozytest-v1',
      'iozytest-v1-runtime',
    ])
    await fire(loadWorker(caches.api).activate)
    expect(caches.deleted).toEqual(['blindtest-20261017', 'iozyplay-v1'])
  })

  it("oublie à l'activation les réponses d'API gardées par les versions d'avant", async () => {
    const caches = fakeCaches(
      [],
      ['http://localhost:8081/test/api/account/me', 'http://localhost:8081/test/assets/a.js']
    )
    await fire(loadWorker(caches.api).activate)
    expect(caches.forgotten).toEqual(['http://localhost:8081/test/api/account/me'])
  })

  it("laisse passer toute l'API et ne sert que sous son préfixe", () => {
    const handlers = loadWorker(fakeCaches([]).api)
    const handled = (url: string) => {
      let responded = false
      handlers.fetch({
        request: { url, method: 'GET' },
        respondWith: () => void (responded = true),
      })
      return responded
    }
    expect(handled('http://localhost:8081/api/auth/me')).toBe(false)
    expect(handled('http://localhost:8081/core/')).toBe(false)
    expect(handled('http://localhost:8081/test/socket.io/?EIO=4')).toBe(false)
    expect(handled('http://localhost:8081/test/api/account/me')).toBe(false)
    expect(handled('http://localhost:8081/test/assets/index-abc.js')).toBe(true)
  })

  it("ouvre le même cache d'un jour à l'autre : rien ne s'accumule", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-10-18T10:00:00Z'))
    const today = fakeCaches([])
    await fire(loadWorker(today.api).install)
    vi.setSystemTime(new Date('2026-10-19T10:00:00Z'))
    const tomorrow = fakeCaches([])
    await fire(loadWorker(tomorrow.api).install)
    expect(tomorrow.opened).toEqual(today.opened)
  })

  describe('serveur endormi', () => {
    const OLD = '<div id="root"></div> ancienne'
    const NEW = '<div id="root"></div> nouvelle'
    afterEach(() => vi.unstubAllGlobals())

    /** Ouvre `/test/amis` ; `cached` : la page gardée, `answer` : ce que le réseau finit par dire */
    function visit(
      cached: string | undefined,
      answer: Promise<Response>,
      assets: Record<string, string> = {}
    ) {
      const stored = new Map(cached ? [['/test/', new Response(cached)]] : [])
      for (const [name, date] of Object.entries(assets))
        stored.set(
          `http://localhost:8081/test/assets/${name}`,
          new Response('', { headers: { date } })
        )
      const cache = {
        match: async (key: string | { url: string }) =>
          stored.get(typeof key === 'string' ? key : key.url)?.clone(),
        keys: async () => [...stored.keys()].map((url) => ({ url })),
        delete: async ({ url }: { url: string }) => stored.delete(url),
        put: async (key: string, response: Response) => void stored.set(key, response),
      }
      const messages: unknown[] = []
      const handlers: Record<string, Handler> = {}
      const self = {
        location: { href: 'http://localhost:8081/test/sw.js', origin: 'http://localhost:8081' },
        addEventListener: (type: string, handler: Handler) => void (handlers[type] = handler),
        clients: { get: async () => ({ postMessage: (m: unknown) => void messages.push(m) }) },
      }
      new Function('self', 'caches', 'console', 'fetch', script)(
        self,
        { open: async () => cache },
        console,
        () => answer
      )
      let response: Promise<Response> = Promise.reject(new Error('sans réponse'))
      let background: Promise<unknown> = Promise.resolve()
      response.catch(() => undefined)
      handlers.fetch({
        request: { url: 'http://localhost:8081/test/amis', method: 'GET', mode: 'navigate' },
        resultingClientId: 'onglet',
        respondWith: (r: Promise<Response>) => void (response = r),
        waitUntil: (p: Promise<unknown>) => void (background = p),
      })
      return {
        text: () => response.then((r) => r.text()),
        background: () => background,
        kept: async () => stored.get('/test/')?.clone().text(),
        messages,
        names: () => [...stored.keys()].map((url) => url.split('/').pop()),
      }
    }

    it('montre la page gardée, puis prévient si une nouvelle version arrive', async () => {
      vi.useFakeTimers()
      let wake = (_: Response) => {}
      const visited = visit(OLD, new Promise((ok) => (wake = ok)))
      const shown = visited.text()
      await vi.advanceTimersByTimeAsync(2000)
      expect(await shown).toBe(OLD)
      wake(new Response(NEW))
      await visited.background()
      expect(await visited.kept()).toBe(NEW)
      expect(visited.messages).toEqual([{ type: 'SHELL_UPDATED' }])
    })

    it('une nouvelle version oublie les fichiers de plus d’un mois, pas les récents', async () => {
      const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toUTCString()
      const assets = { 'vieux.js': ago(40), 'recent.js': ago(3) }
      const visited = visit(OLD, Promise.resolve(new Response(NEW)), assets)
      await visited.text()
      await visited.background()
      expect(visited.names()).toEqual(['', 'recent.js'])

      const same = visit(NEW, Promise.resolve(new Response(NEW)), assets)
      await same.text()
      await same.background()
      expect(same.names()).toEqual(['', 'vieux.js', 'recent.js'])
    })

    it('réseau normal : la version en ligne, sans prévenir', async () => {
      const visited = visit(OLD, Promise.resolve(new Response(NEW)))
      expect(await visited.text()).toBe(NEW)
      await visited.background()
      expect(visited.messages).toEqual([])
    })

    it("la page d'attente de l'hébergeur ou une erreur ne remplace jamais la nôtre", async () => {
      for (const answer of [
        new Response('Service waking up'),
        new Response(NEW, { status: 502 }),
      ]) {
        const visited = visit(OLD, Promise.resolve(answer))
        expect(await visited.text()).toBe(OLD)
        expect(await visited.kept()).toBe(OLD)
      }
    })
  })
})
