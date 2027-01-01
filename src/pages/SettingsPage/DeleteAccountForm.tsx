import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useAccountActions } from '@/lib/account/GameAccount'
import { accountErrorOf } from '@/services/accountService'

interface DeleteAccountFormProps {
  pseudo: string
  onCancel: () => void
}

/** Supprimer son compte : ce qui part avec lui, et le mot de passe pour confirmer */
export default function DeleteAccountForm({ pseudo, onCancel }: DeleteAccountFormProps) {
  const { deleteAccount } = useAccountActions()
  const [current, setCurrent] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!current || busy) return
    setBusy(true)
    setError(null)
    try {
      await deleteAccount(current)
      toast.success('Ton compte est supprimé.')
    } catch (caught) {
      setError(accountErrorOf(caught).message)
      setBusy(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p>
        Ton niveau, tes pièces et tes amis partent avec lui, et ton nom s’efface de tes parties. On
        ne pourra pas le remettre.
      </p>
      {/* Pour que le gestionnaire de mots de passe sache lequel proposer */}
      <input type="text" autoComplete="username" value={pseudo} readOnly hidden />
      <div className={styles.field}>
        <label htmlFor="settings-delete">Mot de passe</label>
        <input
          id="settings-delete"
          className={ds.input}
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'settings-delete-error' : undefined}
          autoFocus
          required
        />
        {error && (
          <span id="settings-delete-error" className={styles.error} role="alert">
            {error}
          </span>
        )}
      </div>
      <div className={styles.choice}>
        <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={onCancel}>
          Garder
        </button>
        <button
          type="submit"
          className={`${ds.btn} iozy-btn--danger`}
          disabled={!current || busy}
          data-sound="delete"
        >
          Supprimer
        </button>
      </div>
    </form>
  )
}
