/**
 * La version de cette page : celle que le serveur annonçait quand elle s'est chargée. Un onglet
 * resté ouvert garde ce numéro après une mise en ligne : c'est à ça qu'on voit qu'il est en retard.
 */
import { useSyncExternalStore } from 'react'
import { versionApi } from '@/api'
import type { SiteVersion } from '@/api'

let page: SiteVersion | null = null
const listeners = new Set<() => void>()

/** Interroge le serveur ; vrai si une autre version que celle de cette page est en ligne. */
export async function checkSiteVersion(): Promise<boolean> {
  let online: SiteVersion
  try {
    online = await versionApi.current()
  } catch {
    return false
  }
  if (!online?.commit) return false
  if (page && page.commit !== online.commit) return true
  // Le numéro peut arriver après le commit, juste après un démarrage du serveur
  if (page?.version !== online.version) {
    page = { version: online.version, commit: online.commit }
    listeners.forEach((listener) => listener())
  }
  return false
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = () => page

export function useSiteVersion(): SiteVersion | null {
  return useSyncExternalStore(subscribe, read, read)
}

/** Pour les tests seulement. */
export function resetSiteVersionForTests() {
  page = null
}
