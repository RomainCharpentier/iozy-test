import { useState, useSyncExternalStore } from 'react'

/** Assez de place pour poser le chat à côté du jeu, sans le cacher derrière son bouton */
const ROOMY = '(min-width: 1280px) and (min-height: 600px)'
const KEY = 'iozytest-chat-hidden'

const readHidden = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(ROOMY)
  query?.addEventListener?.('change', onChange)
  return () => query?.removeEventListener?.('change', onChange)
}

/**
 * Le chat, au salon comme en partie : une colonne ouverte d'office quand l'écran a la place
 * (la fermer est retenu sur l'appareil), sinon un tiroir fermé derrière son bouton.
 */
export function useChatOpen() {
  const docked = useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(ROOMY)?.matches === true,
    () => false
  )
  const [hidden, setHidden] = useState(readHidden)
  const [drawer, setDrawer] = useState(false)
  const setOpen = (open: boolean) => {
    if (!docked) return setDrawer(open)
    setHidden(!open)
    try {
      localStorage.setItem(KEY, open ? '0' : '1')
    } catch {
      // Stockage refusé : le choix vaut pour cet écran
    }
  }
  return { docked, open: docked ? !hidden : drawer, setOpen }
}
