import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { checkPlayerName, NAME_MAX } from '@/components/common/NameSheet'
import { useAccount, useAccountRename } from '@/lib/account/GameAccount'
import { settingsService } from '@/services/settingsService'

/** Changer de pseudo : celui du compte, ou le nom de l'appareil sans compte */
export default function PseudoForm({ name, onDone }: { name: string; onDone: () => void }) {
  const account = useAccount()
  const rename = useAccountRename()
  const [pseudo, setPseudo] = useState(name)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    const problem = checkPlayerName(pseudo) ?? (await rename(pseudo))
    if (problem) {
      setError(problem)
      setBusy(false)
      return
    }
    if (!account) settingsService.updateSetting('username', pseudo.trim())
    toast.success('Pseudo enregistré.')
    onDone()
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.field}>
        <label htmlFor="settings-pseudo">Pseudo</label>
        <input
          id="settings-pseudo"
          className={ds.input}
          value={pseudo}
          onChange={(e) => {
            setPseudo(e.target.value)
            setError(null)
          }}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'settings-pseudo-error' : undefined}
          autoFocus
          required
        />
        {error && (
          <span id="settings-pseudo-error" className={styles.error} role="alert">
            {error}
          </span>
        )}
      </div>
      <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={busy}>
        Enregistrer
      </button>
    </form>
  )
}
