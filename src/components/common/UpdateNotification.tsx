import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { applyPendingUpdate, isGamePath } from '@/utils/serviceWorker'
import { checkSiteVersion } from '@/services/versionService'

/** Un seul toast de mise à jour, quel que soit le nombre de versions annoncées. */
export const UPDATE_TOAST_ID = 'iozytest-update'
const CHECK_INTERVAL_MS = 5 * 60 * 1000

/**
 * Prévient quand une nouvelle version est en ligne, d'après le commit du serveur : le service
 * worker, lui, ne change presque jamais d'une version à l'autre. Vérifié au chargement, à chaque
 * page, au retour sur l'onglet et toutes les 5 minutes ; jamais en partie ni sur la télé.
 */
export function UpdateNotification() {
  const { pathname } = useLocation()

  useEffect(() => {
    // Un worker remplacé pendant une partie s'applique au premier écran hors de /game.
    applyPendingUpdate(pathname)

    if (isGamePath(pathname) || pathname === '/ecran') {
      toast.dismiss(UPDATE_TOAST_ID)
      return
    }
    let alive = true
    const check = async () => {
      if (document.hidden || !(await checkSiteVersion()) || !alive) return
      toast('Une mise à jour est disponible', {
        id: UPDATE_TOAST_ID,
        duration: Infinity,
        icon: '🔄',
        action: { label: 'Mettre à jour', onClick: () => window.location.reload() },
      })
    }
    check()
    const interval = setInterval(check, CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      alive = false
      clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
    }
  }, [pathname])

  return null
}
