import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useGameState } from '@/lib/game/GameContext'
import { useSiteVersion } from '@/services/versionService'
import Header from '@/components/layout/Header'
import RoomReturn from '@/components/layout/RoomReturn'
import TabBar from '@/components/layout/TabBar'
import styles from '@/components/layout/AppShell.module.scss'
import appStyles from '@/App.module.scss'

/** `wide` : la largeur de l'en-tête, pour tous les écrans (maquettes du 2026-12-29) ;
 *  `game` : la partie, qui remplit la fenêtre sous l'en-tête ; `medium` : l'atelier d'avatars. */
type ContentWidth = 'wide' | 'medium' | 'game'

const contentWidthFor = (pathname: string): ContentWidth =>
  pathname.startsWith('/atelier-avatars') ? 'medium' : 'wide'

/**
 * La coquille : l'en-tête, le même partout (2026-12-29), la barre au pouce sous 1024 px,
 * la grille de page, le pied de page. Le pied de chaque page porte la version en
 * ligne (demande du propriétaire, 2026-12-22 ; elle était dans les Réglages).
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { gameState } = useGameState()
  const site = useSiteVersion()

  // L'écran du salon (`/ecran`, N-03) vit hors de la coquille : une télé n'a pas de navigation.
  if (pathname === '/ecran') {
    return <div className={appStyles.app}>{children}</div>
  }

  const inRoom = pathname.startsWith('/salon/')
  const inGame = inRoom && gameState?.stage === 'game'

  return (
    <div className={styles.shell}>
      {/* Le premier arrêt de tabulation : sauter l'en-tête (P2-2) */}
      <a href="#contenu" className={styles.skipLink}>
        Aller au contenu
      </a>
      <Header />
      <main
        id="contenu"
        tabIndex={-1}
        data-width={inGame ? 'game' : contentWidthFor(pathname)}
        className={styles.main}
      >
        {children}
      </main>
      {!inGame && (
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
      )}
      {/* Dans un salon ou son invitation, le pouce trouve « Entrer », « Lancer » ou la réponse ; la
          marque ramène à l'accueil */}
      {!inRoom && !pathname.startsWith('/rejoindre/') && <TabBar />}
      <RoomReturn />
    </div>
  )
}
