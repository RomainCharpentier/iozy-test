import { lazy, useState, type ComponentType } from 'react'
import { ignoringStaleBuild } from '@/utils/staleBuild'

/** Le fichier d'une page n'est pas arrivé (réseau coupé) : on peut réessayer */
export class PageLoadError extends Error {}

/**
 * Une page chargée à la demande, et d'avance par `preload` : elle s'affiche alors tout de suite,
 * là où `lazy` seul repasse toujours par la forme d'attente.
 */
export function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  let ready: ComponentType | null = null
  const preload = () =>
    load().then(
      (module) => {
        ready = module.default
        return module
      },
      (cause) => {
        throw new PageLoadError('Page non chargée', { cause })
      }
    )
  const Later = lazy(preload)
  function Page() {
    // Choisi une fois : changer de composant en route remonterait la page
    const [Shown] = useState<ComponentType>(() => ready ?? Later)
    return <Shown />
  }
  return Object.assign(Page, { preload })
}

/** Charge des pages d'avance, l'une après l'autre ; un échec ne se voit pas, le clic réessaiera */
export async function preloadPages(pages: { preload: () => Promise<unknown> }[]): Promise<void> {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (connection?.saveData) return
  for (const page of pages) await ignoringStaleBuild(page.preload).catch(() => undefined)
}
