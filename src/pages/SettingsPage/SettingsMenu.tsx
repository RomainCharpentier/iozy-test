import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'
import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { LogOut, RotateCcw, UserX, Volume2 } from 'lucide-react'
import { toast } from 'sonner'
import { settingsService, UserSettings } from '@/services/settingsService'
import { soundManager } from '@/utils/sounds'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import BackLink from '@/components/common/BackLink'
import SectionHeader from '@/components/common/SectionHeader'
import { destinationLabelFor } from '@/components/layout/navItems'
import { useAccount, useAccountActions } from '@/lib/account/GameAccount'
import { ERASED_NAME, eraseMyName } from '@/services/eveningService'

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'
// Le commit construit, pour savoir si une correction est en ligne (F-01)
const COMMIT = typeof __APP_COMMIT__ !== 'undefined' ? __APP_COMMIT__ : ''

/** Les réglages : une colonne étroite, une carte par sujet (Son, Compte), chaque
 *  changement enregistré aussitôt, la zone de danger à part, teintée. Le thème se
 *  change dans l'en-tête ; le nom et l'avatar, dans le Profil. */
export default function SettingsMenu() {
  // Le lien retour NOMME d'où l'on vient (l'en-tête passe son origine en state).
  const back = destinationLabelFor((useLocation().state as { from?: string } | null)?.from)
  const [settings, setSettings] = useState<UserSettings>(settingsService.getSettings())
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)
  const account = useAccount()
  const { logout } = useAccountActions()

  const erase = async () => {
    setConfirmErase(false)
    try {
      const count = await eraseMyName()
      toast.success(
        count > 0 ? 'Ton nom est retiré de tes parties.' : 'Ton nom n’apparaît dans aucune partie.'
      )
    } catch {
      toast.error('Impossible d’effacer ton nom pour l’instant. Réessaie dans un moment.')
    }
  }

  const signOut = async () => {
    try {
      await logout()
      toast.success('Tu es déconnecté. Tes parties restent sur ton compte.')
    } catch {
      toast.error('Impossible de te déconnecter pour l’instant.')
    }
  }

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

  const mediaVolume = useMediaVolume()

  const confirmReset = () => {
    settingsService.resetSettings()
    const defaultSettings = settingsService.getSettings()
    setSettings(defaultSettings)
    setMediaVolume(defaultSettings.mediaVolume)
    soundManager.playClick()
    setShowResetDialog(false)
  }

  return (
    <div className={styles.page}>
      <BackLink to={back.to} label={back.label} />
      <SectionHeader level={1} title="Réglages" />

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="settings-sound">
        <SectionHeader title={<span id="settings-sound">Son</span>} />

        <div className={styles.field}>
          <div className={styles.row}>
            <label htmlFor="mediaVolume" className={styles.label}>
              Volume des vidéos
            </label>
            <output htmlFor="mediaVolume" className={styles.value}>
              {mediaVolume} %
            </output>
          </div>
          <input
            id="mediaVolume"
            type="range"
            min="0"
            max="100"
            step="5"
            value={mediaVolume}
            onChange={(e) => setMediaVolume(parseInt(e.target.value))}
            className={styles.slider}
          />
        </div>

        <div className={styles.row}>
          <label htmlFor="soundEnabled" className={styles.rowLabel}>
            Effets sonores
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
              Volume des effets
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

      <section className={`${ds.card} ${styles.card}`} aria-labelledby="settings-account">
        <SectionHeader title={<span id="settings-account">Compte</span>} />
        <div className={styles.actions}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => setConfirmErase(true)}
          >
            <UserX size={16} aria-hidden="true" />
            Effacer mon nom des parties
          </button>
          {account && (
            <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={signOut}>
              <LogOut size={16} aria-hidden="true" />
              Se déconnecter
            </button>
          )}
        </div>
      </section>

      <section className={styles.dangerZone} aria-labelledby="settings-reset">
        <SectionHeader
          title={<span id="settings-reset">Réinitialiser</span>}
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
      <ConfirmDialog
        isOpen={confirmErase}
        title="Effacer ton nom ?"
        message={`On garde les scores, jamais ce que tu as tapé de faux. Ton nom devient « ${ERASED_NAME} » dans toutes tes parties, pour tout le monde. On ne pourra pas le remettre.`}
        confirmText="Effacer mon nom"
        cancelText="Garder"
        variant="warning"
        onConfirm={erase}
        onCancel={() => setConfirmErase(false)}
      />
    </div>
  )
}
