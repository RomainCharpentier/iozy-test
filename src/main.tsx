import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App'
// Police de la charte IozyTest (auto-hébergée) : Plus Jakarta Sans, une seule
// famille, 800 pour les titres. Voir docs/CHARTE.md.
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import '@fontsource/plus-jakarta-sans/800.css'
// Les classes du paquet `iozykit` (boutons, champs, barres de verre), puis la
// charte propre à IozyTest, qui donne leurs valeurs aux rôles `--iozy-*`.
import 'iozykit/css/tokens.css'
import '@/styles/charte.css'
import 'iozykit/css/base.css'
import 'iozykit/css/components.css'
import '@/styles/main.scss'
import '@/services/settingsService'
import { loadCustomSkins } from '@/lib/avatar/customSkins'
import { installUiSounds } from '@/utils/uiSounds'
import { registerServiceWorker } from '@/utils/serviceWorker'
import { reloadOnStaleBuild } from '@/utils/staleBuild'

// Désinscrire le service worker en développement AVANT de monter l'app
// pour éviter qu'il serve des anciennes versions en cache
const isDevelopment = import.meta.env.DEV || import.meta.env.MODE === 'development'

if (isDevelopment && 'serviceWorker' in navigator) {
  // Désinscrire immédiatement tous les service workers
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      registration.unregister()
    })
  })

  // Vider tous les caches
  if ('caches' in window) {
    ;(window.caches as CacheStorage).keys().then((cacheNames) => {
      cacheNames.forEach((cacheName) => {
        ;(window.caches as CacheStorage).delete(cacheName)
      })
    })
  }
}

// Enregistrer le service worker (sera désactivé en développement par la fonction)
registerServiceWorker()
reloadOnStaleBuild()
installUiSounds()
// Tout avatar attend cette liste : demandée avec le reste, pas après les manifestes
void loadCustomSkins()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
