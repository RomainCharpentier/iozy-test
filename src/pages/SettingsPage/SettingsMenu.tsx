import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Moon, RotateCcw, Sun, Volume2 } from 'lucide-react'
import { settingsService, UserSettings } from '@/services/settingsService'
import { soundManager } from '@/utils/sounds'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import BackLink from '@/components/common/BackLink'
import SectionHeader from '@/components/common/SectionHeader'
import { destinationLabelFor } from '@/components/layout/navItems'
import { radioGroupKeys } from '@/lib/radioGroupKeys'

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'
// Le commit construit, pour savoir si une correction est en ligne (F-01)
const COMMIT = typeof __APP_COMMIT__ !== 'undefined' ? __APP_COMMIT__ : ''

/** Les réglages, comme la page Profil d'IozyCore : une colonne étroite, une
 *  carte par sujet, chaque changement enregistré aussitôt (pas de bouton
 *  « Enregistrer »), et la zone de danger à part, teintée. */
export default function SettingsMenu() {
  // Le lien retour NOMME d'où l'on vient (l'en-tête passe son origine en state).
  const back = destinationLabelFor((useLocation().state as { from?: string } | null)?.from)
  const [settings, setSettings] = useState<UserSettings>(settingsService.getSettings())
  const [showResetDialog, setShowResetDialog] = useState(false)

  const handleSettingChange = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    const newSettings = { ...settings, [key]: value }
    setSettings(newSettings)
    settingsService.updateSetting(key, value)

    // settingsService applique déjà le son ; on ne fait qu'entendre le changement.
    if (key === 'soundEnabled') {
      if (value) {
        soundManager.playClick()
      }
    } else if (key === 'soundVolume') {
      if (settings.soundEnabled) {
        soundManager.playClick()
      }
    }
  }

  const confirmReset = () => {
    settingsService.resetSettings()
    const defaultSettings = settingsService.getSettings()
    setSettings(defaultSettings)
    soundManager.playClick()
    setShowResetDialog(false)
  }

  return (
    <div className={styles.page}>
      <BackLink to={back.to} label={back.label} />
      <SectionHeader
        level={1}
        title="Réglages"
        subtitle="Ces réglages restent sur cet appareil et s'appliquent aussitôt."
      />

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="settings-account">
        <SectionHeader
          title={<span id="settings-account">Ton nom et ton avatar</span>}
          subtitle="Ils se règlent dans ton profil, avec ou sans compte."
          action={
            <Link to="/profil" className={`${ds.btn} ${ds.btnSecondary}`}>
              Ouvrir mon profil
            </Link>
          }
        />
      </section>

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="settings-sound">
        <SectionHeader
          title={<span id="settings-sound">Son</span>}
          subtitle="Les sons de l'interface : clics, départ de manche, bonne réponse."
        />
        <div className={styles.row}>
          <label htmlFor="soundEnabled" className={styles.rowLabel}>
            Activer les sons
          </label>
          <span className={styles.toggleSwitch}>
            <input
              type="checkbox"
              id="soundEnabled"
              checked={settings.soundEnabled}
              onChange={(e) => handleSettingChange('soundEnabled', e.target.checked)}
            />
            <label htmlFor="soundEnabled" className={styles.toggleLabel} aria-hidden="true">
              <span className={styles.toggleSlider}></span>
            </label>
          </span>
        </div>

        <div className={styles.field}>
          <div className={styles.row}>
            <label htmlFor="soundVolume" className={styles.label}>
              Volume
            </label>
            <output htmlFor="soundVolume" className={styles.value}>
              {settings.soundVolume} %
            </output>
          </div>
          <input
            id="soundVolume"
            type="range"
            min="0"
            max="100"
            value={settings.soundVolume}
            onChange={(e) => handleSettingChange('soundVolume', parseInt(e.target.value))}
            className={styles.slider}
            disabled={!settings.soundEnabled}
          />
        </div>

        <div>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => {
              if (settings.soundEnabled) {
                soundManager.playSuccess()
              }
            }}
            disabled={!settings.soundEnabled}
          >
            <Volume2 size={16} aria-hidden="true" />
            Tester le son
          </button>
        </div>
      </section>

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="settings-appearance">
        <SectionHeader
          title={<span id="settings-appearance">Apparence</span>}
          subtitle="Le thème se change aussi depuis l'en-tête, en un clic."
        />
        <div
          role="radiogroup"
          aria-label="Thème"
          className={styles.segmented}
          onKeyDown={radioGroupKeys}
        >
          <button
            type="button"
            role="radio"
            aria-checked={settings.theme === 'dark'}
            tabIndex={settings.theme === 'dark' ? 0 : -1}
            className={`${ds.chip} ${settings.theme === 'dark' ? ds.chipActive : ''}`}
            onClick={() => handleSettingChange('theme', 'dark')}
          >
            <Moon size={14} aria-hidden="true" />
            Sombre
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={settings.theme === 'light'}
            tabIndex={settings.theme === 'light' ? 0 : -1}
            className={`${ds.chip} ${settings.theme === 'light' ? ds.chipActive : ''}`}
            onClick={() => handleSettingChange('theme', 'light')}
          >
            <Sun size={14} aria-hidden="true" />
            Clair
          </button>
        </div>
      </section>

      <section className={styles.dangerZone} aria-labelledby="settings-reset">
        <SectionHeader
          title={<span id="settings-reset">Réinitialiser</span>}
          subtitle="Remet le nom de cet appareil, le son, le thème et le format de partie à leurs valeurs d'origine."
          action={
            <button
              type="button"
              className={`${ds.btn} ${ds.btnDanger}`}
              onClick={() => setShowResetDialog(true)}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Réinitialiser
            </button>
          }
        />
      </section>

      <p className={styles.version}>
        IozyTest · version {VERSION}
        {COMMIT && <> · {COMMIT}</>}
      </p>

      <ConfirmDialog
        isOpen={showResetDialog}
        title="Réinitialiser les réglages ?"
        message="Le nom de joueur de cet appareil, le son, le thème et le format de partie reviennent à leurs valeurs d'origine. Ton compte et tes parties ne bougent pas."
        confirmText="Réinitialiser"
        cancelText="Garder"
        onConfirm={confirmReset}
        onCancel={() => setShowResetDialog(false)}
      />
    </div>
  )
}
