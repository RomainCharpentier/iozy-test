import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { applyPendingUpdate, onNewWorkerActive } from '@/utils/serviceWorker'

/** Un seul toast de mise à jour, quel que soit le nombre de versions annoncées. */
export const UPDATE_TOAST_ID = 'iozytest-sw-update'
const CHECK_INTERVAL_MS = 5 * 60 * 1000

/**
 * Composant pour notifier l'utilisateur lorsqu'une mise à jour du service worker est disponible
 */
export function UpdateNotification() {
  const { pathname } = useLocation()

  // Une version arrivée pendant une partie s'applique au premier écran hors de /game.
  useEffect(() => {
    applyPendingUpdate(pathname)
  }, [pathname])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    // Le rechargement quand un nouveau worker prend le contrôle est géré à
    // un seul endroit, utils/serviceWorker.ts : un second écouteur ici
    // rechargeait sans condition, donc aussi à la toute première visite.

    let alive = true
    let registration: ServiceWorkerRegistration | undefined

    const onUpdateFound = () => {
      const newWorker = registration?.installing
      if (!newWorker) return
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state !== 'installed' || !navigator.serviceWorker.controller) return
        toast('Une mise à jour est disponible', {
          id: UPDATE_TOAST_ID,
          duration: Infinity,
          icon: '🔄',
          action: {
            label: 'Mettre à jour',
            onClick: () => {
              newWorker.postMessage({ type: 'SKIP_WAITING' })
              // Même règle que la mise à jour automatique : jamais de rechargement en
              // pleine partie, il attend alors la sortie de /game.
              onNewWorkerActive()
            },
          },
        })
      })
    }

    // Vérifier : un onglet qui part pendant la vérification fait rejeter update(), rien à dire.
    const checkForUpdates = () => {
      registration?.update().catch(() => undefined)
    }

    // L'écouteur est posé une seule fois : le reposer à chaque vérification
    // empilait un toast de plus toutes les 5 minutes.
    navigator.serviceWorker.getRegistration().then((found) => {
      if (!alive || !found) return
      registration = found
      registration.addEventListener('updatefound', onUpdateFound)
      checkForUpdates()
    })

    const interval = setInterval(checkForUpdates, CHECK_INTERVAL_MS)

    return () => {
      alive = false
      clearInterval(interval)
      registration?.removeEventListener('updatefound', onUpdateFound)
    }
  }, [])

  return null
}
