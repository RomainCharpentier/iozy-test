import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useGameState } from '@/lib/game/GameContext'
import DesktopHeader from '@/components/layout/DesktopHeader'
import MobileHeader from '@/components/layout/MobileHeader'
import TabBar from '@/components/layout/TabBar'
import styles from '@/components/layout/AppShell.module.scss'
import appStyles from '@/App.module.scss'

/** Trois largeurs de contenu nommées plutôt que des tests de route épars :
 *  `wide` pour l'éditeur (tables), `narrow` pour les réglages (formulaire),
 *  `medium` pour tout ce qui se joue (et le Profil : la carte du joueur et ses choix). */
type ContentWidth = 'wide' | 'medium' | 'narrow'

function contentWidthFor(pathname: string): ContentWidth {
  if (pathname.startsWith('/editeur') || pathname.startsWith('/salon/')) return 'wide'
  if (pathname.startsWith('/utilisateurs')) return 'wide'
  // La cabine du Profil : la scène et l'inventaire côte à côte
  if (pathname.startsWith('/profil')) return 'wide'
  if (pathname.startsWith('/soirees')) return 'narrow'
  if (pathname.startsWith('/reglages')) return 'narrow'
  return 'medium'
}

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'
// Le commit construit, pour savoir si une correction est en ligne (F-01)
const COMMIT = typeof __APP_COMMIT__ !== 'undefined' ? __APP_COMMIT__ : ''

/**
 * La coquille : en-tête (bureau) ou en-tête compact + barre au pouce (mobile),
 * la grille de page, le pied de page. Un seul point de bascule, 1024 px, tenu
 * par le CSS de AppShell.module.scss.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { gameState } = useGameState()

  // La partie (plein écran, son propre bandeau et sa propre barre) vit HORS de la
  // coquille, sous la même adresse que son salon (`/salon/:code`).
  // L'écran du salon (`/ecran`, N-03) aussi : une télé n'a pas de navigation.
  if ((pathname.startsWith('/salon/') && gameState?.stage === 'game') || pathname === '/ecran') {
    return <div className={appStyles.app}>{children}</div>
  }

  return (
    <div className={styles.shell}>
      <DesktopHeader />
      <MobileHeader />
      <main data-width={contentWidthFor(pathname)} className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        {/* Servie sous /test à côté d'IozyCore, l'app a la page d'accueil à la
            racine du même site ; seule et à la racine (Vercel, dev), elle n'en a pas. */}
        {import.meta.env.BASE_URL !== '/' && (
          <>
            <a href="/">Toutes les apps</a> ·{' '}
          </>
        )}
        IozyTest · version {VERSION}
        {COMMIT && <> · {COMMIT}</>}
      </footer>
      <TabBar />
    </div>
  )
}
