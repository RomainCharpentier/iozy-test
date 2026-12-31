import { Link, useLocation } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { visibleNavItems } from '@/components/layout/navItems'
import { useNavBadges } from '@/components/layout/useNavBadges'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useWatchProposals } from '@/lib/bank/proposalCount'
import { toggleMediaMuted, useMediaMuted } from '@/hooks/useMediaMuted'
import AccountLink from '@/components/layout/AccountLink'
import CastButton from '@/components/layout/CastButton'
import AppSwitcher from '@/components/layout/AppSwitcher'
import HeaderMenu from '@/components/layout/HeaderMenu'
import styles from '@/components/layout/Header.module.scss'

/**
 * Le bandeau du haut, le même sur chaque page et à chaque largeur, partie comprise : le site et
 * le joueur (marque, destinations, télé, son, réglages, compte). Rien du salon ni de la partie :
 * c'est `RoomBar`, sur la scène.
 */
export default function Header() {
  const { pathname } = useLocation()
  const linkState = useProfileLink()
  const canEdit = useCanEdit()
  const navItems = visibleNavItems(canEdit, useAccount()?.admin === true)
  useWatchProposals(canEdit === true)
  const badges = useNavBadges()
  const muted = useMediaMuted()
  const sound = muted ? 'Rétablir le son' : 'Couper le son'
  return (
    <header className={styles.header}>
      <div className={`${styles.capsule} ${styles.site}`}>
        <AppSwitcher />
      </div>
      <div className={`${styles.capsule} ${styles.center}`}>
        <nav className={styles.nav} aria-label="Navigation principale">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              state={linkState}
              aria-current={item.activeWhen(pathname) ? 'page' : undefined}
              className={styles.link}
            >
              {item.label}
              {badges[item.to] > 0 && <span className={styles.badge}>{badges[item.to]}</span>}
            </Link>
          ))}
        </nav>
      </div>
      <div className={`${styles.capsule} ${styles.tools}`}>
        <CastButton />
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.wide}`}
          aria-label={sound}
          title={sound}
          aria-pressed={muted}
          data-sound={muted ? 'off' : 'on'}
          onClick={toggleMediaMuted}
          data-testid="mute-button"
        >
          {muted ? (
            <VolumeX size={20} aria-hidden="true" />
          ) : (
            <Volume2 size={20} aria-hidden="true" />
          )}
        </button>
        <HeaderMenu />
        <AccountLink />
      </div>
    </header>
  )
}
