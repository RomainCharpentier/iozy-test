import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { libraryApi } from '@/services/libraryService'

/** Changer de page ne redemande pas plus souvent */
const REFRESH_MS = 30_000

// Un seul nombre pour le menu et l'éditeur : traiter une proposition le change tout de suite
let count = 0
let readAt = 0
const listeners = new Set<() => void>()

export function setProposalCount(next: number): void {
  count = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Les sons proposés qui attendent un éditeur */
export const useProposalCount = () => useSyncExternalStore(subscribe, () => count)

/** Relit ce nombre au fil des pages, pour un éditeur, hors des salons */
export function useWatchProposals(canEdit: boolean): void {
  const { pathname } = useLocation()
  useEffect(() => {
    if (!canEdit) {
      readAt = 0
      setProposalCount(0)
      return
    }
    if (pathname.startsWith('/salon/') || Date.now() - readAt < REFRESH_MS) return
    readAt = Date.now()
    libraryApi.pending().then(
      (list) => setProposalCount(list.length),
      () => undefined
    )
  }, [canEdit, pathname])
}
