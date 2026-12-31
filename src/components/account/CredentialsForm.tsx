import styles from '@/components/account/CredentialsForm.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { useAccountActions } from '@/lib/account/GameAccount'
import {
  accountErrorOf,
  checkSignup,
  PASSWORD_MIN,
  PSEUDO_MAX,
  type AccountError,
} from '@/services/accountService'
import { getLocalPlayerAvatar } from '@/utils/playerAvatar'

export type Mode = 'login' | 'signup'

/** Les erreurs du formulaire, chacune sous son champ ; `form` : celles sans champ */
type FormErrors = Partial<Record<'pseudo' | 'password' | 'form', string>>

/** Toutes les erreurs d'une inscription d'un coup (`checkSignup` s'arrête à la première) */
function signupErrors(pseudo: string, password: string): FormErrors {
  const first = checkSignup(pseudo, password)
  if (!first) return {}
  const errors: FormErrors = { [first.field ?? 'form']: first.message }
  if (first.field === 'pseudo' && password.length < PASSWORD_MIN) {
    errors.password = `Ton mot de passe fait au moins ${PASSWORD_MIN} caractères.`
  }
  return errors
}

/** Une erreur du serveur, rangée sous son champ */
function errorsOf(error: AccountError): FormErrors {
  const field = error.field === 'pseudo' || error.field === 'password' ? error.field : 'form'
  return { [field]: error.message }
}

interface CredentialsFormProps {
  /** Le nom déjà tapé ou connu sur l'appareil */
  name: string
  /** Ouvre « J’ai déjà un compte » d'emblée */
  startWithLogin?: boolean
  /** Passer de l'un à l'autre ; faux quand le choix vient d'être fait à côté */
  tabs?: boolean
  /** Le curseur dans le premier champ vide */
  autoFocus?: boolean
  onSignup: () => void
  onLogin: (pseudo: string) => void
  onMode?: (mode: Mode) => void
}

/** Se connecter ou créer un compte : pseudo et mot de passe, rien d'autre */
export default function CredentialsForm({
  name,
  startWithLogin = false,
  tabs = true,
  autoFocus = false,
  onSignup,
  onLogin,
  onMode,
}: CredentialsFormProps) {
  const { login, signup } = useAccountActions()
  const [mode, setMode] = useState<Mode>(startWithLogin ? 'login' : 'signup')
  const [pseudo, setPseudo] = useState(name)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const local = mode === 'signup' ? signupErrors(pseudo, password) : {}
    if (Object.keys(local).length > 0) {
      setErrors(local)
      return
    }
    setBusy(true)
    setErrors({})
    try {
      if (mode === 'signup') {
        await signup(pseudo, password, getLocalPlayerAvatar())
        onSignup()
      } else {
        const account = await login(pseudo, password)
        toast.success(`Content de te revoir, ${account.pseudo}.`)
        onLogin(account.pseudo)
      }
    } catch (caught) {
      const error = accountErrorOf(caught)
      setErrors(errorsOf(error))
      // Un pseudo pris ne rend pas le mot de passe faux : on ne le vide pas
      if (error.field === 'password' || (mode === 'login' && error.field !== 'pseudo')) {
        setPassword('')
      }
    } finally {
      setBusy(false)
    }
  }

  const switchTo = (next: Mode) => {
    setMode(next)
    onMode?.(next)
    setErrors({})
  }

  const signingUp = mode === 'signup'

  return (
    <>
      {tabs && (
        <div className={`${page.seg} ${styles.tabs}`} role="tablist" aria-label="Compte">
          <button
            type="button"
            role="tab"
            aria-selected={signingUp}
            onClick={() => switchTo('signup')}
          >
            Créer un compte
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!signingUp}
            onClick={() => switchTo('login')}
          >
            J’ai déjà un compte
          </button>
        </div>
      )}
      <form className={styles.form} onSubmit={submit} noValidate data-testid="account-form">
        <div className={styles.field}>
          <label htmlFor="profile-pseudo">Pseudo</label>
          <input
            id="profile-pseudo"
            className={ds.input}
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            maxLength={PSEUDO_MAX}
            autoComplete="username"
            autoFocus={autoFocus && !name}
            aria-invalid={errors.pseudo ? true : undefined}
            aria-describedby={errors.pseudo ? 'profile-pseudo-error' : undefined}
            required
          />
          {errors.pseudo && (
            <span
              id="profile-pseudo-error"
              className={styles.error}
              role="alert"
              data-testid="account-error-pseudo"
            >
              {errors.pseudo}
            </span>
          )}
        </div>
        <div className={styles.field}>
          <label htmlFor="profile-password">Mot de passe</label>
          <div className={styles.password}>
            <input
              id="profile-password"
              className={ds.input}
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={signingUp ? `${PASSWORD_MIN} caractères au moins` : undefined}
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              autoFocus={autoFocus && name !== ''}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? 'profile-password-error' : undefined}
              required
            />
            <button
              type="button"
              className={page.iconBtn}
              aria-label="Montrer le mot de passe"
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
            >
              {visible ? (
                <EyeOff size={20} aria-hidden="true" />
              ) : (
                <Eye size={20} aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <span
              id="profile-password-error"
              className={styles.error}
              role="alert"
              data-testid="account-error-password"
            >
              {errors.password}
            </span>
          )}
        </div>
        {errors.form && (
          <p className={styles.error} role="alert" data-testid="account-error">
            {errors.form}
          </p>
        )}
        <button
          type="submit"
          className={`${ds.btn} ${ds.btnPrimary} ${styles.submit}`}
          disabled={busy}
        >
          {signingUp ? (
            <UserPlus size={20} aria-hidden="true" />
          ) : (
            <LogIn size={20} aria-hidden="true" />
          )}
          {signingUp ? 'Créer mon compte' : 'Se connecter'}
        </button>
      </form>
    </>
  )
}
