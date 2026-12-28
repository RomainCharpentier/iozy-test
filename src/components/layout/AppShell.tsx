import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useGameState } from '@/lib/game/GameContext'
import { useSiteVersion } from '@/services/versionService'
import Header from '@/components/layout/Header'
import { HeaderSlotsProvider } from '@/components/layout/HeaderSlots'
import TabBar from '@/components/layout/TabBar'
import styles from '@/components/layout/AppShell.module.scss'
import appStyles from '@/App.module.scss'

/** Quatre largeurs de contenu nommées plutôt que des tests de route épars :
 *  `wide` pour l'accueil, le salon et l'éditeur (la largeur de l'en-tête),
 *  `narrow` pour les réglages (formulaire),
 *  `game` pour la partie (elle remplit la fenêtre sous l'en-tête), `medium` pour le reste. */
type ContentWidth = 'wide' | 'medium' | 'narrow' | 'game'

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
    <HeaderSlotsProvider>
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
        {/* Dans un salon, le pouce trouve « Lancer » ou la réponse ; la marque ramène à l'accueil */}
        {!inRoom && <TabBar />}
      </div>
    </HeaderSlotsProvider>
  )
}
