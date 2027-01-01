import { useLocation } from 'react-router-dom'
import { NAV_ITEMS } from '@/components/layout/navItems'
import browse from '@/styles/shared/Browse.module.scss'
import styles from '@/components/layout/PageSkeleton.module.scss'

/** La forme de la page demandée, le temps que son fichier arrive ; l'en-tête, lui, ne bouge pas. */
export default function PageSkeleton() {
  const { pathname } = useLocation()
  const isLibrary = pathname.startsWith('/bibliotheque')
  // La Bibliothèque a son titre dans son bandeau
  const title =
    !isLibrary && NAV_ITEMS.find((item) => item.to === pathname && !item.adminOnly)?.label
  const [shape, count] = isLibrary
    ? (['library', 2] as const)
    : /^\/(salon|rejoindre|ecran)/.test(pathname)
      ? (['scene', 1] as const)
      : (['panels', 2] as const)
  return (
    <div className={`${browse.screen} ${styles.screen}`} role="status" aria-busy="true">
      <span className="iozy-sr-only">Chargement…</span>
      {title && (
        <p className={`${browse.title} ${styles.title}`} aria-hidden="true">
          {title}
        </p>
      )}
      <div className={`${styles.shapes} ${styles[shape]}`} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="iozy-skeleton" />
        ))}
      </div>
    </div>
  )
}
