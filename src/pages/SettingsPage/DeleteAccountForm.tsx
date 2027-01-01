import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { useAccountActions } from '@/lib/account/GameAccount'
import { accountErrorOf } from '@/services/accountService'

/** Supprimer son compte : le mot de passe, puis une confirmation. Rien ne revient. */
export default function DeleteAccountForm({ pseudo }: { pseudo: string }) {
  const { deleteAccount } = useAccountActions()
  const [current, setCurrent] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (current) setAsking(true)
  }

  const confirm = async () => {
    setAsking(false)
    try {
      await deleteAccount(current)
      toast.success('Ton compte est supprimé.')
    } catch (caught) {
      setError(accountErrorOf(caught).message)
    }
  }

  return (
    <form className={styles.password} onSubmit={submit} noValidate>
      {/* Pour que le gestionnaire de mots de passe sache lequel proposer */}
      <input type="text" autoComplete="username" value={pseudo} readOnly hidden />
      <div className={styles.passwordField}>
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
      <button type="submit" className={`${ds.btn} ${ds.btnSecondary}`} disabled={!current}>
        Continuer
      </button>
      <ConfirmDialog
        isOpen={asking}
        title="Supprimer ton compte ?"
        message="Ton niveau, tes pièces et tes amis partent avec lui, et ton nom s’efface de tes parties. On ne pourra pas le remettre."
        confirmText="Supprimer mon compte"
        cancelText="Garder"
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </form>
  )
}
