import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import * as Popover from '@radix-ui/react-popover'
import { Moon, Settings, SlidersHorizontal, Sun } from 'lucide-react'
import { useIsLightTheme } from '@/hooks/useIsLightTheme'
import { useMediaMuted, toggleMediaMuted } from '@/hooks/useMediaMuted'
import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'
import { settingsService } from '@/services/settingsService'
import styles from '@/components/layout/Header.module.scss'

/** Le bouton des réglages : le son et le thème sous la main, le reste sur la page Réglages. */
export default function HeaderMenu() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const light = useIsLightTheme()
  const muted = useMediaMuted()
  const volume = useMediaVolume()
  const close = () => setOpen(false)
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
