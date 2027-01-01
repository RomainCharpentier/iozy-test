import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import * as Popover from '@radix-ui/react-popover'
import { ChevronRight, Settings } from 'lucide-react'
import Volumes from '@/components/common/Volumes'
import { useSetting } from '@/hooks/useSetting'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { settingsService, THEMES } from '@/services/settingsService'
import styles from '@/components/layout/HeaderMenu.module.scss'
import header from '@/components/layout/Header.module.scss'

/** Le bouton des réglages : le son et le thème sous la main, le reste sur la page Réglages.
 *  Sur téléphone, une feuille en bas de l'écran. */
export default function HeaderMenu() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const theme = useSetting('theme')
  // La feuille couvre l'écran : toucher à côté la ferme, sans rien toucher d'autre
  const sheet = window.matchMedia?.('(max-width: 639px)').matches === true
  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={sheet}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={header.iconBtn}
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
          alignOffset={13}
          sideOffset={12}
          collisionPadding={8}
          aria-label="Réglages"
        >
          <Volumes />
          <div className={styles.row}>
            <span>Thème</span>
            <div
              className={styles.seg}
              role="radiogroup"
              aria-label="Thème"
              onKeyDown={radioGroupKeys}
            >
              {THEMES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={theme === id}
                  tabIndex={theme === id ? 0 : -1}
                  onClick={() => settingsService.updateSetting('theme', id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {!pathname.startsWith('/reglages') && (
            <Link
              to="/reglages"
              // L'origine, pour que le lien retour des réglages NOMME d'où l'on vient.
              state={{ from: pathname }}
              className={styles.all}
              onClick={() => setOpen(false)}
            >
              Tous les réglages
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
