import { Link, useLocation } from 'react-router-dom'
import { visibleNavItems } from '@/components/layout/navItems'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useNavBadges } from '@/components/layout/useNavBadges'
import header from '@/components/layout/Header.module.scss'
import styles from '@/components/layout/AppShell.module.scss'

/** Barre au pouce (< 1024 px) : la capsule de verre d'IozyKit
 *  (`.iozy-onglets`), avec les destinations de cette app, comme la barre du
 *  haut. Les autres apps Iozy s'ouvrent par la marque, en haut de l'écran. */
export default function TabBar() {
  const { pathname } = useLocation()
  const linkState = useProfileLink()
  const navItems = visibleNavItems(useCanEdit(), useAccount()?.admin === true)
  const badges = useNavBadges()
  return (
    <nav
      className={`iozy-verre iozy-verre--fort iozy-onglets ${styles.tabBar}`}
      aria-label="Navigation principale"
    >
      {navItems.map(({ to, label, icon: Icone, activeWhen }) => {
        const actif = activeWhen(pathname)
        return (
          <Link
            key={to}
            to={to}
            state={linkState}
            aria-current={actif ? 'page' : undefined}
            className="iozy-onglets__onglet"
          >
            <Icone size={20} strokeWidth={actif ? 2.15 : 1.75} aria-hidden="true" />
            <span>{label}</span>
            {badges[to] > 0 && (
              <span className={`${header.badge} ${styles.tabBadge}`}>{badges[to]}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
