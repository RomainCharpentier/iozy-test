import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { isServerSlow, subscribeServerSlow } from '@/api/client'

const TOAST_ID = 'iozytest-slow'

/**
 * Le serveur endormi met une minute à revenir : une attente longue se dit. Pas au salon, où
 * `ConnectionBanner` parle déjà.
 */
export function SlowServer() {
  const slow = useSyncExternalStore(subscribeServerSlow, isServerSlow)
  const inRoom = useLocation().pathname.startsWith('/salon/')
  const shown = slow && !inRoom
  useEffect(() => {
    if (!shown) return
    toast.loading('Le serveur tarde à répondre…', { id: TOAST_ID, duration: Infinity })
    return () => {
      toast.dismiss(TOAST_ID)
    }
  }, [shown])
  return null
}
