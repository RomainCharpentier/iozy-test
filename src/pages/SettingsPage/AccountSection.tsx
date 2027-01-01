import styles from '@/pages/SettingsPage/SettingsMenu.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight, LogIn, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { knownPlayerName } from '@/components/common/NameSheet'
import { useSetting } from '@/hooks/useSetting'
import { useAccount, useAccountActions } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import DeleteAccountForm from '@/pages/SettingsPage/DeleteAccountForm'
import PasswordForm from '@/pages/SettingsPage/PasswordForm'
import PseudoForm from '@/pages/SettingsPage/PseudoForm'

const PANES = {
  pseudo: 'Pseudo',
  password: 'Mot de passe',
  delete: 'Supprimer ton compte ?',
}
type Pane = keyof typeof PANES

/** Le compte : ses lignes, ou le formulaire de celle qu'on a ouverte, à la même place */
export default function AccountSection() {
  const account = useAccount()
  const { logout } = useAccountActions()
  const loginLink = useProfileLink(true)
  // Sans compte, le nom de l'appareil : relu quand il change
  useSetting('username')
  const name = knownPlayerName(account?.pseudo)
  const [pane, setPane] = useState<Pane | null>(null)
  // La ligne quittée reprend le focus au retour
  const [left, setLeft] = useState<Pane | null>(null)

  const close = () => {
    setLeft(pane)
    setPane(null)
  }

  const signOut = async () => {
    try {
      await logout()
      toast.success('Tu es déconnecté.')
    } catch {
      toast.error('Impossible de te déconnecter pour l’instant.')
    }
  }

  // Un compte parti (supprimé, déconnecté ailleurs) referme ce qui lui appartenait
  if (pane && (account || pane === 'pseudo')) {
    return (
      <section className={styles.account} aria-labelledby="settings-account">
        <div className={styles.paneHead}>
          <button type="button" className={page.iconBtn} aria-label="Compte" onClick={close}>
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <h3 id="settings-account">{PANES[pane]}</h3>
        </div>
        {pane === 'pseudo' && <PseudoForm name={name} onDone={close} />}
        {pane === 'password' && <PasswordForm pseudo={account!.pseudo} onDone={close} />}
        {pane === 'delete' && <DeleteAccountForm pseudo={account!.pseudo} onCancel={close} />}
      </section>
    )
  }

  return (
    <section className={styles.account} aria-labelledby="settings-account">
      <h3 id="settings-account">Compte</h3>
      <button
        type="button"
        className={styles.line}
        autoFocus={left === 'pseudo'}
        onClick={() => setPane('pseudo')}
      >
        Pseudo
        <span>{name || 'Invité'}</span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      {account && (
        <button
          type="button"
          className={styles.line}
          autoFocus={left === 'password'}
          onClick={() => setPane('password')}
        >
          Mot de passe
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
      <div className={styles.foot}>
        {account ? (
          <button type="button" className={styles.pill} onClick={signOut}>
            <LogOut size={15} aria-hidden="true" />
            Se déconnecter
          </button>
        ) : (
          <Link to="/profil" state={loginLink} className={styles.pill}>
            <LogIn size={15} aria-hidden="true" />
            Se connecter
          </Link>
        )}
        {account && !account.admin && (
          <button
            type="button"
            className={styles.delete}
            autoFocus={left === 'delete'}
            onClick={() => setPane('delete')}
          >
            Supprimer mon compte
          </button>
        )}
      </div>
    </section>
  )
}
