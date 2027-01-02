/**
 * La version de cette page : le commit que le serveur y a écrit, sinon (en dev) celui qu'il
 * annonçait quand elle s'est chargée. Un onglet resté ouvert ou une page sortie du cache garde ce
 * commit après une mise en ligne : c'est à ça qu'on voit qu'elle est en retard.
 */
import { useSyncExternalStore } from 'react'
import { versionApi } from '@/api'
import type { SiteVersion } from '@/api'

const fromPage = (): SiteVersion | null => {
  const commit = document.querySelector<HTMLMetaElement>('meta[name="iozytest-commit"]')?.content
  return commit ? { version: null, commit } : null
}

let page = fromPage()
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
  page = fromPage()
}
