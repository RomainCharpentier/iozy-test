import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'
import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import { useState, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  CircleUserRound,
  KeyRound,
  LogOut,
  Play,
  RotateCcw,
  Trash2,
  UserX,
  Volume2,
} from 'lucide-react'
import { toast } from 'sonner'
import { settingsService, UserSettings } from '@/services/settingsService'
import { soundManager } from '@/utils/sounds'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { destinationLabelFor } from '@/components/layout/navItems'
import { useAccount, useAccountActions } from '@/lib/account/GameAccount'
import DeleteAccountForm from '@/pages/SettingsPage/DeleteAccountForm'
import PasswordForm from '@/pages/SettingsPage/PasswordForm'
import MyCard from '@/pages/ProfilePage/ui/MyCard'
import { ERASED_NAME, eraseMyName } from '@/services/eveningService'

/** Les réglages : la carte du joueur, le son, puis le compte et la remise à zéro. Chaque
 *  changement s'enregistre aussitôt. Le thème se change dans l'en-tête ; le personnage, dans
 *  le Profil. */
export default function SettingsMenu() {
  // Le lien retour NOMME d'où l'on vient (l'en-tête passe son origine en state).
  const back = destinationLabelFor((useLocation().state as { from?: string } | null)?.from)
  const [settings, setSettings] = useState<UserSettings>(settingsService.getSettings())
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)
  const [editPassword, setEditPassword] = useState(false)
  const [deleting, setDeleting] = useState(false)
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
    if (key === 'soundVolume') soundManager.playIfQuiet('notch')
  }

  const mediaVolume = useMediaVolume()

  const confirmReset = () => {
    settingsService.resetSettings()
    const defaultSettings = settingsService.getSettings()
    setSettings(defaultSettings)
    setMediaVolume(defaultSettings.mediaVolume)
    setShowResetDialog(false)
  }

  return (
    <div className={page.page}>
      <MyCard />
      <div className={page.main}>
        <section className={`${page.panel} ${styles.panel}`} aria-labelledby="settings-title">
          <div className={page.head}>
            <Link to={back.to} className={page.iconBtn} aria-label={back.label} title={back.label}>
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
            <h2 id="settings-title" className={page.title}>
              Réglages
            </h2>
          </div>
          <h3 className={page.subtitle}>
            <Volume2 size={20} aria-hidden="true" />
            Son
          </h3>

          <div className={styles.field}>
            <label htmlFor="mediaVolume">Volume des vidéos</label>
            <output htmlFor="mediaVolume">{mediaVolume} %</output>
            <input
              id="mediaVolume"
              type="range"
              min="0"
              max="100"
              step="5"
              value={mediaVolume}
              onChange={(e) => setMediaVolume(parseInt(e.target.value))}
              className={styles.slider}
              style={{ '--v': `${mediaVolume}%` } as CSSProperties}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="soundVolume">Volume des effets</label>
            <output htmlFor="soundVolume">{settings.soundVolume} %</output>
            <input
              id="soundVolume"
              type="range"
              min="0"
              max="100"
              value={settings.soundVolume}
              onChange={(e) => handleSettingChange('soundVolume', parseInt(e.target.value))}
              className={styles.slider}
              style={{ '--v': `${settings.soundVolume}%` } as CSSProperties}
              disabled={!settings.soundEnabled}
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

          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary} ${styles.test}`}
            onClick={() => soundManager.play('right')}
            disabled={!settings.soundEnabled}
          >
            <Play size={16} fill="currentColor" aria-hidden="true" />
            Tester le son
          </button>
        </section>

        <section
          className={`${page.panel} ${page.grow} ${styles.panel}`}
          aria-labelledby="settings-account"
        >
          <h3 id="settings-account" className={page.subtitle}>
            <CircleUserRound size={20} aria-hidden="true" />
            Compte
          </h3>
          <div className={styles.rows}>
            {account && (
              <div className={styles.row}>
                <b>{account.pseudo}</b>
                <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={signOut}>
                  <LogOut size={16} aria-hidden="true" />
                  Se déconnecter
                </button>
              </div>
            )}
            {account && (
              <div className={styles.row}>
                <span>Mot de passe</span>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  aria-label="Changer mon mot de passe"
                  aria-expanded={editPassword}
                  onClick={() => setEditPassword(!editPassword)}
                >
                  <KeyRound size={16} aria-hidden="true" />
                  Changer
                </button>
              </div>
            )}
            {account && editPassword && (
              <PasswordForm pseudo={account.pseudo} onDone={() => setEditPassword(false)} />
            )}
            <div className={styles.row}>
              <span>Mon nom dans les parties</span>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary}`}
                aria-label="Effacer mon nom des parties"
                onClick={() => setConfirmErase(true)}
              >
                <UserX size={16} aria-hidden="true" />
                Effacer
              </button>
            </div>
            <div className={styles.row}>
              <span>Réglages d’origine</span>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnTertiary} ${styles.reset}`}
                onClick={() => setShowResetDialog(true)}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Réinitialiser
              </button>
            </div>
            {account && !account.admin && (
              <div className={styles.row}>
                <span>Mon compte</span>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnTertiary} ${styles.reset}`}
                  aria-label="Supprimer mon compte"
                  aria-expanded={deleting}
                  onClick={() => setDeleting(!deleting)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Supprimer
                </button>
              </div>
            )}
            {account && !account.admin && deleting && <DeleteAccountForm pseudo={account.pseudo} />}
          </div>
        </section>
      </div>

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
