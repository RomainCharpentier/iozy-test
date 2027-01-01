import { Link, useLocation } from 'react-router-dom'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import styles from '@/components/layout/AccountLink.module.scss'

/**
 * Le compte, le même sur chaque page : sans compte, « Connexion » ; avec, son avatar cerclé de la
 * couleur vive (classe `.iozy-avatar` d'IozyKit), son pseudo et son niveau quand il y a la place.
 * Les deux mènent au Profil.
 */
export default function AccountLink() {
  const account = useAccount()
  const state = useProfileLink(true)
  const here = useLocation().pathname.startsWith('/profil')
  return account ? (
    <Link
      to="/profil"
      className={styles.player}
      title={`Mon profil — ${account.pseudo}`}
      aria-label={`${account.pseudo} Niv. ${account.level}, mon profil`}
      aria-current={here ? 'page' : undefined}
      data-testid="account-link"
    >
      <span className="iozy-verre iozy-avatar">
        <PlayerAvatar look={account.look} className={styles.avatar} />
      </span>
      <span className={styles.who}>
        <b>{account.pseudo}</b>
        <span className={styles.level}>
          Niv. {account.level}
          <span className={styles.track}>
            <i style={{ width: `${account.levelPercent ?? 0}%` }} />
          </span>
        </span>
      </span>
    </Link>
  ) : (
    <Link to="/profil" state={state} className="iozy-compte" data-testid="account-link">
      Connexion
    </Link>
  )
}
