import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import * as Popover from '@radix-ui/react-popover'
import { CircleUserRound, Moon, Settings, SlidersHorizontal, Sun } from 'lucide-react'
import { useAccount } from '@/lib/account/GameAccount'
import { useIsLightTheme } from '@/hooks/useIsLightTheme'
import { useMediaMuted, toggleMediaMuted } from '@/hooks/useMediaMuted'
import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'
import { useHeaderSlotRefs } from '@/components/layout/HeaderSlots'
import { settingsService } from '@/services/settingsService'
import styles from '@/components/layout/Header.module.scss'

/** Le bouton des réglages : le son et le thème sous la main, le reste sur la page Réglages.
 *  Sur un petit écran, il reçoit aussi ce qui ne tient pas dans l'en-tête. */
export default function HeaderMenu() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const account = useAccount()
  const light = useIsLightTheme()
  const muted = useMediaMuted()
  const volume = useMediaVolume()
  const slots = useHeaderSlotRefs()
  const close = () => setOpen(false)
  // Un clic dans la place : ses boutons viennent d'un portail, React ne le ferait pas remonter ici
  const setMenu = slots?.menu
  const menuRef = useCallback(
    (node: HTMLDivElement | null) => {
      setMenu?.(node)
      // Après le bouton lui-même : fermer d'abord le retirerait de la page avant son clic
      node?.addEventListener('click', () => setTimeout(() => setOpen(false)))
    },
    [setMenu]
  )
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="Réglages"
          title="Réglages"
          data-testid="header-menu"
        >
          <Settings size={20} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.menu}
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label="Réglages"
        >
          {/* Le toucher d'une action de l'écran (Pause) referme le menu */}
          <div ref={menuRef} className={styles.menuSlot} />
          <label className={styles.volume}>
            Son
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMediaVolume(Number(e.target.value))
                if (muted) toggleMediaMuted()
              }}
              aria-label="Volume des extraits"
              data-testid="volume-slider"
            />
          </label>
          <button
            type="button"
            className={styles.menuItem}
            onClick={() => settingsService.updateSetting('theme', light ? 'dark' : 'light')}
          >
            {light ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
            {light ? 'Thème sombre' : 'Thème clair'}
          </button>
          {/* Petit écran, dans un salon : le compte n'a plus sa place dans l'en-tête */}
          <Link to="/profil" className={`${styles.menuItem} ${styles.menuNarrow}`} onClick={close}>
            <CircleUserRound size={18} aria-hidden="true" />
            {account ? 'Mon profil' : 'Connexion'}
          </Link>
          <Link
            to="/reglages"
            // L'origine, pour que le lien retour des réglages NOMME d'où l'on vient.
            state={{ from: pathname }}
            className={styles.menuItem}
            aria-current={pathname.startsWith('/reglages') ? 'page' : undefined}
            onClick={close}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            Tous les réglages
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
