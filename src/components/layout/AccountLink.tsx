import { Link, useLocation } from 'react-router-dom'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import styles from '@/components/layout/AccountLink.module.scss'

/**
 * Le compte, le même sur chaque page : sans compte, « Connexion » ; avec, son avatar
 * cerclé de la couleur vive (classe `.iozy-avatar` d'IozyKit). Les deux mènent au Profil.
 */
export default function AccountLink() {
  const account = useAccount()
  const state = useProfileLink(true)
  const here = useLocation().pathname.startsWith('/profil')
  return account ? (
    <Link
      to="/profil"
      className="iozy-verre iozy-avatar"
      title={`Mon profil — ${account.pseudo}`}
      aria-label={`Mon profil — ${account.pseudo}`}
      aria-current={here ? 'page' : undefined}
      data-testid="account-link"
    >
      <PlayerAvatar look={account.look} className={styles.avatar} />
    </Link>
  ) : (
    <Link to="/profil" state={state} className="iozy-compte" data-testid="account-link">
      Connexion
    </Link>
  )
}
