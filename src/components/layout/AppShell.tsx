import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useGameState } from '@/lib/game/GameContext'
import { useSiteVersion } from '@/services/versionService'
import DesktopHeader from '@/components/layout/DesktopHeader'
import MobileHeader from '@/components/layout/MobileHeader'
import TabBar from '@/components/layout/TabBar'
import RoomReturn from '@/components/layout/RoomReturn'
import styles from '@/components/layout/AppShell.module.scss'
import appStyles from '@/App.module.scss'

/** Trois largeurs de contenu nommées plutôt que des tests de route épars :
 *  `wide` pour l'accueil, le salon et l'éditeur (la largeur de l'en-tête),
 *  `narrow` pour les réglages (formulaire),
 *  `medium` pour tout ce qui se joue (et le Profil : la carte du joueur et ses choix). */
type ContentWidth = 'wide' | 'medium' | 'narrow'

function contentWidthFor(pathname: string): ContentWidth {
  // L'accueil occupe toute la largeur de l'en-tête (DA 4b)
  if (pathname === '/') return 'wide'
  if (pathname.startsWith('/editeur') || pathname.startsWith('/salon/')) return 'wide'
  if (pathname.startsWith('/utilisateurs')) return 'wide'
  // La cabine du Profil : la scène et l'inventaire côte à côte
  if (pathname.startsWith('/profil')) return 'wide'
  if (pathname.startsWith('/soirees')) return 'narrow'
  if (pathname.startsWith('/reglages')) return 'narrow'
  return 'medium'
}

/**
 * La coquille : en-tête (bureau) ou en-tête compact + barre au pouce (mobile),
 * la grille de page, le pied de page. Un seul point de bascule, 1024 px, tenu
 * par le CSS de AppShell.module.scss. Le pied de chaque page porte la version en
 * ligne (demande du propriétaire, 2026-12-22 ; elle était dans les Réglages).
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { gameState } = useGameState()
  const site = useSiteVersion()

  // La partie (plein écran, son propre bandeau et sa propre barre) vit HORS de la
  // coquille, sous la même adresse que son salon (`/salon/:code`).
  // L'écran du salon (`/ecran`, N-03) aussi : une télé n'a pas de navigation.
  if (pathname.startsWith('/salon/') && gameState?.stage === 'game') {
    // Toute la largeur : `.gameScreen` se borne lui-même, plus large que les pages
    return <div className={`${appStyles.app} ${appStyles.appWide}`}>{children}</div>
  }
  if (pathname === '/ecran') {
    return <div className={appStyles.app}>{children}</div>
  }

  return (
    <div className={styles.shell}>
      {/* Le premier arrêt de tabulation : sauter l'en-tête (P2-2) */}
      <a href="#contenu" className={styles.skipLink}>
        Aller au contenu
      </a>
      <DesktopHeader />
      <MobileHeader />
      <main
        id="contenu"
        tabIndex={-1}
        data-width={contentWidthFor(pathname)}
        className={styles.main}
      >
        {children}
      </main>
      <footer className={styles.footer}>
        {/* Servie sous /test à côté d'IozyCore, l'app a la page d'accueil à la
            racine du même site ; seule et à la racine (Vercel, dev), elle n'en a pas. */}
        {import.meta.env.BASE_URL !== '/' && <a href="/">Toutes les apps</a>}
        {site && (
          <span data-testid="site-version">
            {site.version && `v${site.version} · `}
            {site.commit?.slice(0, 7)}
          </span>
        )}
      </footer>
      <RoomReturn />
      <TabBar />
    </div>
  )
}
