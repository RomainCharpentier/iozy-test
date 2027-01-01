import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import dark from '@/pages/SettingsPage/accueil-sombre.webp'
import light from '@/pages/SettingsPage/accueil-clair.webp'
import { useSyncExternalStore, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import Volumes from '@/components/common/Volumes'
import { destinationLabelFor } from '@/components/layout/navItems'
import { useSetting } from '@/hooks/useSetting'
import { wideStageOf } from '@/lib/avatar/player'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import AccountSection from '@/pages/SettingsPage/AccountSection'
import { ORIGINAL_PREFERENCES, settingsService, THEMES } from '@/services/settingsService'

const PREFERENCES = Object.keys(ORIGINAL_PREFERENCES) as (keyof typeof ORIGINAL_PREFERENCES)[]

const isOriginal = () =>
  PREFERENCES.every((key) => settingsService.getSetting(key) === ORIGINAL_PREFERENCES[key])

const restoreOriginal = () => {
  const before = settingsService.getSettings()
  settingsService.saveSettings(ORIGINAL_PREFERENCES)
  toast.success('Réglages d’origine remis.', {
    action: {
      label: 'Annuler',
      onClick: () =>
        settingsService.saveSettings(
          Object.fromEntries(PREFERENCES.map((key) => [key, before[key]]))
        ),
    },
  })
}

const watchFullscreen = (listener: () => void) => {
  document.addEventListener('fullscreenchange', listener)
  return () => document.removeEventListener('fullscreenchange', listener)
}
const isFullscreen = () => Boolean(document.fullscreenElement)

interface SwitchProps {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <label className={styles.row} data-off={disabled}>
      {label}
      <input
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}

/** Les réglages, d'un seul bloc : le son dans le studio, l'affichage et le compte à côté.
 *  Chaque changement s'enregistre aussitôt. */
export default function SettingsMenu() {
  // Le lien retour NOMME d'où l'on vient (l'en-tête passe son origine en state).
  const back = destinationLabelFor((useLocation().state as { from?: string } | null)?.from)
  const theme = useSetting('theme')
  const animations = useSetting('animations')
  const chatSound = useSetting('chatSound')
  const tickSound = useSetting('tickSound')
  const effects = useSetting('soundVolume')
  const effectsOn = useSetting('soundEnabled')
  const silent = !effectsOn || effects === 0
  const original = useSyncExternalStore(settingsService.subscribe, isOriginal)
  const fullscreen = useSyncExternalStore(watchFullscreen, isFullscreen)

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.header}>
          <Link to={back.to} className={page.iconBtn} aria-label={back.label} title={back.label}>
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h2 className={styles.title}>Réglages</h2>
          {!original && (
            <button type="button" className={styles.original} onClick={restoreOriginal}>
              <RotateCcw size={15} aria-hidden="true" />
              Réglages d’origine
            </button>
          )}
        </header>
        <div className={styles.board}>
          <section
            className={styles.studio}
            data-theme="dark"
            aria-label="Son"
            style={{ '--studio': `url("${wideStageOf()}")` } as CSSProperties}
          >
            <Volumes wide />
            <Switch
              label="Son des messages"
              checked={chatSound}
              disabled={silent}
              onChange={(on) => settingsService.updateSetting('chatSound', on)}
            />
            <Switch
              label="Son des dernières secondes"
              checked={tickSound}
              disabled={silent}
              onChange={(on) => settingsService.updateSetting('tickSound', on)}
            />
          </section>
          <div className={styles.side}>
            <section aria-labelledby="settings-display">
              <h3 id="settings-display">Affichage</h3>
              <div
                className={styles.looks}
                role="radiogroup"
                aria-label="Thème"
                onKeyDown={radioGroupKeys}
                style={
                  { '--dark': `url("${dark}")`, '--light': `url("${light}")` } as CSSProperties
                }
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
                    <span className={styles.shot} data-look={id} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
              <Switch
                label="Animations"
                checked={animations}
                onChange={(on) => settingsService.updateSetting('animations', on)}
              />
              {/* Un iPhone n'a pas de plein écran */}
              {document.fullscreenEnabled && (
                <Switch
                  label="Plein écran"
                  checked={fullscreen}
                  onChange={(on) =>
                    (on
                      ? document.documentElement.requestFullscreen()
                      : document.exitFullscreen()
                    ).catch(() => {})
                  }
                />
              )}
            </section>
            <AccountSection />
          </div>
        </div>
      </div>
    </div>
  )
}
