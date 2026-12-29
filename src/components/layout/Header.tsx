import { Link, useLocation } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { visibleNavItems } from '@/components/layout/navItems'
import { useAccount } from '@/lib/account/GameAccount'
import { useCanEdit } from '@/hooks/useCanEdit'
import { toggleMediaMuted, useMediaMuted } from '@/hooks/useMediaMuted'
import AccountLink from '@/components/layout/AccountLink'
import CastButton from '@/components/layout/CastButton'
import AppSwitcher from '@/components/layout/AppSwitcher'
import HeaderMenu from '@/components/layout/HeaderMenu'
import RoomReturn from '@/components/layout/RoomReturn'
import { useHeaderSlotRefs } from '@/components/layout/HeaderSlots'
import styles from '@/components/layout/Header.module.scss'

/**
 * Le bandeau du haut, le même sur chaque page et à chaque largeur, partie comprise : la
 * marque, les destinations (au pouce sous 1024 px, `TabBar`), la pastille du salon, puis les
 * boutons et l'avatar. L'écran d'un salon y pose les siens (`HeaderSlot`).
 */
export default function Header() {
  const { pathname } = useLocation()
  const navItems = visibleNavItems(useCanEdit(), useAccount()?.admin === true)
  const slots = useHeaderSlotRefs()
  const muted = useMediaMuted()
  const sound = muted ? 'Rétablir le son' : 'Couper le son'
  return (
    <header className={styles.header} data-room={pathname.startsWith('/salon/') || undefined}>
      <AppSwitcher />
      <nav className={styles.nav} aria-label="Navigation principale">
        {navItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-current={item.activeWhen(pathname) ? 'page' : undefined}
            className={styles.link}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div ref={slots?.room} className={styles.slot} />
      <RoomReturn />
      <div className={styles.tools}>
        <div ref={slots?.tools} className={styles.slot} />
        <CastButton />
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.wide}`}
          aria-label={sound}
          title={sound}
          aria-pressed={muted}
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
