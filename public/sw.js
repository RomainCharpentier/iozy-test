// Service Worker pour le cache offline
// Un nom de cache fixe. Il était daté « pour forcer la mise à jour », mais le
// script est réévalué à chaque réveil du worker : chaque jour ouvrait de
// nouveaux caches, et la purge ne tourne qu'à l'activation d'une nouvelle
// version du worker, donc les anciens restaient pour toujours. Rien de périmé
// n'est servi avec un nom fixe : la page passe réseau d'abord (sauf serveur
// endormi), seuls les fichiers immuables (`assets/`, images, polices) viennent du cache.
const CACHE_VERSION = 'iozytest-v1'
const CACHE_NAME = CACHE_VERSION
const RUNTIME_CACHE = CACHE_VERSION + '-runtime'

// Le chemin sous lequel l'app est servie ('/' ou '/test/') : celui du script
// lui-même. Tout ce qui suit s'exprime par rapport à lui.
const BASE = new URL('./', self.location.href).pathname

// Assets à mettre en cache lors de l'installation
const PRECACHE_ASSETS = [
  BASE,
  BASE + 'index.html',
  BASE + 'offline.html',
]

// Stratégie de cache : Cache First pour les assets statiques
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)

  if (cached) {
    return cached
  }

  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    console.error('Cache first failed:', error)
    // Retourner une page offline si disponible
    const offlinePage = await cache.match(BASE + 'offline.html')
    if (offlinePage) {
      return offlinePage
    }
    throw error
  }
}

// Stratégie de cache : réseau d'abord, le cache s'il ne répond pas
async function networkFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE)

  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(request, response.clone())
    }
    return response
  } catch (error) {
    console.error('Network first failed, trying cache:', error)
    const cached = await cache.match(request)
    if (cached) {
      return cached
    }
    throw error
  }
}

// Une mise en ligne change le nom des fichiers, les anciens ne servent plus. Seulement ceux de plus
// d'un mois : un onglet encore ouvert sur la version d'avant peut demander les siens.
const ASSET_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

async function forgetOldAssets(cache) {
  for (const request of await cache.keys()) {
    if (!new URL(request.url, self.location.href).pathname.startsWith(BASE + 'assets/')) continue
    const response = await cache.match(request)
    const date = Date.parse(response?.headers.get('date') ?? '')
    if (Date.now() - date > ASSET_MAX_AGE_MS) await cache.delete(request)
  }
}

// Le serveur gratuit s'endort : au-delà, on ouvre la page gardée au lieu d'un écran vide
const SHELL_TIMEOUT_MS = 2000

// Toutes les adresses de l'app rendent la même page, gardée sous BASE. Une réponse qui n'est pas
// elle (page d'attente ou d'erreur de l'hébergeur) ne la remplace jamais.
async function shell(event) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(BASE)
  const before = cached ? await cached.clone().text() : null
  let served = false

  const network = fetch(event.request).then(async (response) => {
    const text = response.ok ? await response.clone().text() : ''
    if (!text.includes('id="root"')) return { response, ours: false }
    if (text !== before) await cache.put(BASE, response.clone())
    // La page gardée est déjà à l'écran et une nouvelle version vient d'arriver
    if (served && text !== before) {
      const client = await self.clients.get(event.resultingClientId)
      if (client) client.postMessage({ type: 'SHELL_UPDATED' })
    }
    return { response, ours: true, changed: text !== before }
  })

  if (!cached) {
    return network.then(
      ({ response }) => response,
      async (error) => {
        const offline = await cache.match(BASE + 'offline.html')
        if (offline) return offline
        throw error
      }
    )
  }
  event.waitUntil(
    network.then(({ changed }) => (changed ? forgetOldAssets(cache) : undefined)).catch(() => undefined)
  )
  const first = await Promise.race([
    network.catch(() => null),
    new Promise((resolve) => setTimeout(resolve, SHELL_TIMEOUT_MS, null)),
  ])
  if (first && first.ours) return first.response
  served = true
  return cached
}

// Installation du service worker
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...')
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Precaching assets...')
      return cache.addAll(PRECACHE_ASSETS).catch((error) => {
        console.warn('[SW] Precaching failed:', error)
      })
    })
  )
  self.skipWaiting()
})

// Activation du service worker
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...')
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== RUNTIME_CACHE) {
            console.log('[SW] Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          }
        })
      )
    }).then(async () => {
      // Réponses de l'API gardées par les versions d'avant
      const runtime = await caches.open(RUNTIME_CACHE)
      const kept = await runtime.keys()
      await Promise.all(
        kept
          .filter((request) => new URL(request.url).pathname.startsWith(BASE + 'api/'))
          .map((request) => runtime.delete(request))
      )
    })
  )
  self.clients.claim()
})

// Domaines publicitaires à bloquer
const AD_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'googleads.g.doubleclick.net',
  'adservice.google.com',
  'adservice.google.fr',
  'pagead2.googlesyndication.com',
  'tpc.googlesyndication.com',
  'www.googletagmanager.com',
  'www.google-analytics.com',
  'googleads.g.doubleclick.net',
  'pubads.g.doubleclick.net',
  'securepubads.g.doubleclick.net',
  'ads.youtube.com',
  'adclick.g.doubleclick.net'
]

// Patterns d'URLs publicitaires YouTube à bloquer
const AD_PATTERNS = [
  /\/api\/stats\/ads/,
  /\/pagead\//,
  /\/ads\//,
  /\/advertising\//,
  /\/get_ads/,
  /\/ptracking/,
  /\/log_event/,
  /\/videoplayback.*adformat=/,
  /\/videoplayback.*ad_/,
  /\/get_midroll/,
  /\/get_video_ads/
]

// Fonction pour vérifier si une URL est une publicité
function isAdRequest(url) {
  // Vérifier les domaines publicitaires
  if (AD_DOMAINS.some(domain => url.hostname.includes(domain))) {
    return true
  }

  // Vérifier les patterns d'URLs publicitaires
  if (AD_PATTERNS.some(pattern => pattern.test(url.pathname + url.search))) {
    return true
  }

  // Bloquer les requêtes vers googlevideo.com qui contiennent des paramètres publicitaires
  if (url.hostname.includes('googlevideo.com')) {
    const adParams = ['adformat', 'ad_', 'adformat=', 'ad_break', 'ad_slot']
    if (adParams.some(param => url.search.includes(param) || url.pathname.includes(param))) {
      return true
    }
  }

  return false
}

// Interception des requêtes
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Bloquer les requêtes publicitaires
  if (isAdRequest(url)) {
    console.log('[SW] Blocked ad request:', url.href)
    // Retourner une réponse vide pour bloquer la publicité
    event.respondWith(new Response(null, { status: 204, statusText: 'No Content' }))
    return
  }

  // Ignorer les requêtes non-GET
  if (request.method !== 'GET') {
    return
  }

  // Ignorer les requêtes Socket.io
  if (url.pathname.startsWith(BASE + 'socket.io/')) {
    return
  }

  // Le reste du site n'est pas notre affaire : l'API commune (/api, qui dit
  // qui est connecté) et les autres apps vont au réseau, jamais en cache.
  if (url.origin === self.location.origin && !url.pathname.startsWith(BASE)) {
    return
  }

  // L'API ne se garde jamais : hors ligne, un compte déconnecté réapparaîtrait
  if (url.origin === self.location.origin && url.pathname.startsWith(BASE + 'api/')) {
    return
  }

  // Laisser passer les requêtes YouTube normales (embed, vidéo, etc.)
  // mais bloquer les publicités via isAdRequest() ci-dessus

  // Une page de l'app (pas un fichier ouvert dans l'onglet)
  if (request.mode === 'navigate' && !/\.[a-z0-9]+$/i.test(url.pathname)) {
    event.respondWith(shell(event))
    return
  }

  // Une empreinte dans chaque nom : jamais modifié
  if (url.origin === self.location.origin && url.pathname.startsWith(BASE + 'assets/')) {
    event.respondWith(cacheFirst(request))
    return
  }

  // Network First avec fallback cache pour les autres scripts et styles
  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    event.respondWith(networkFirst(request))
    return
  }

  // Cache First pour les assets statiques non-critiques (images, fonts)
  if (
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.jpeg') ||
    url.pathname.endsWith('.gif') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.woff') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname.endsWith('.ttf') ||
    url.pathname.endsWith('.eot') ||
    url.pathname.startsWith(BASE + 'src/')
  ) {
    event.respondWith(cacheFirst(request))
    return
  }

  // Pour les autres requêtes (HTML, etc.), utiliser Network First
  event.respondWith(networkFirst(request))
})

// Gestion des messages depuis le client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }

  if (event.data && event.data.type === 'CACHE_URLS') {
    event.waitUntil(
      caches.open(RUNTIME_CACHE).then((cache) => {
        return cache.addAll(event.data.urls)
      })
    )
  }
})

