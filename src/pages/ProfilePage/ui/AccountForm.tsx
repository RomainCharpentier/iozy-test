import styles from '@/pages/ProfilePage/ui/AccountForm.module.scss'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import CredentialsForm, { type Mode } from '@/components/account/CredentialsForm'
import Scene from '@/components/common/Scene'
import { settingsService } from '@/services/settingsService'

interface AccountFormProps {
  startWithLogin?: boolean
  onSignup: () => void
  onLogin: () => void
}

/** Le Profil sans compte : la carte pour en créer un ou se connecter */
export default function AccountForm({
  startWithLogin = false,
  onSignup,
  onLogin,
}: AccountFormProps) {
  const [mode, setMode] = useState<Mode>(startWithLogin ? 'login' : 'signup')
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <Scene
          bg="aurore"
          figures={[{ id: 'orbit', look: { avatar: 'orbit-7', palette: 'origin' } }]}
          className={styles.scene}
        />
        <section className={styles.side} aria-label="Compte">
          <h1 className="iozy-sr-only">{mode === 'signup' ? 'Créer un compte' : 'Se connecter'}</h1>
          <CredentialsForm
            name={settingsService.getSetting('username') || ''}
            startWithLogin={startWithLogin}
            onSignup={onSignup}
            onLogin={onLogin}
            onMode={setMode}
          />
          {/* Sans compte, les parties jouées sur cet appareil restent à portée */}
          <Link to="/profil?onglet=parties" className={styles.link}>
            Mes soirées
          </Link>
        </section>
      </div>
    </div>
  )
}
