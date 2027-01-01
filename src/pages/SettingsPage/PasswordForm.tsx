import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  accountErrorOf,
  changePassword,
  PASSWORD_MIN,
  type AccountError,
} from '@/services/accountService'

const FIELDS = [
  { name: 'current', label: 'Actuel', autoComplete: 'current-password' },
  { name: 'password', label: 'Nouveau', autoComplete: 'new-password' },
] as const

/** Changer son mot de passe : l'actuel, puis le nouveau. Les autres appareils sont déconnectés. */
export default function PasswordForm({ pseudo, onDone }: { pseudo: string; onDone: () => void }) {
  const [values, setValues] = useState({ current: '', password: '' })
  const [error, setError] = useState<AccountError | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (values.password.length < PASSWORD_MIN) {
      setError({ message: `Au moins ${PASSWORD_MIN} caractères.`, field: 'password' })
      return
    }
    setBusy(true)
    setError(null)
    try {
      await changePassword(values.current, values.password)
      toast.success('Mot de passe changé. Tes autres appareils sont déconnectés.')
      onDone()
    } catch (caught) {
      setError(accountErrorOf(caught))
      setBusy(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate data-testid="password-form">
      {/* Pour que le gestionnaire de mots de passe sache quel compte mettre à jour */}
      <input type="text" autoComplete="username" value={pseudo} readOnly hidden />
      <div className={styles.pair}>
        {FIELDS.map(({ name, label, autoComplete }, index) => {
          const message = error?.field === name ? error.message : null
          return (
            <div key={name} className={styles.field}>
              <label htmlFor={`settings-${name}`}>{label}</label>
              <input
                id={`settings-${name}`}
                className={ds.input}
                type="password"
                autoComplete={autoComplete}
                value={values[name]}
                onChange={(e) => setValues({ ...values, [name]: e.target.value })}
                aria-invalid={message ? true : undefined}
                aria-describedby={message ? `settings-${name}-error` : undefined}
                autoFocus={index === 0}
                required
              />
              {message && (
                <span id={`settings-${name}-error`} className={styles.error} role="alert">
                  {message}
                </span>
              )}
            </div>
          )
        })}
      </div>
      {error && !error.field && (
        <p className={styles.error} role="alert">
          {error.message}
        </p>
      )}
      <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={busy}>
        Enregistrer
      </button>
    </form>
  )
}
