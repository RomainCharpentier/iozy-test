import { Link, useLocation } from 'react-router-dom'
import { useAccount } from '@/lib/account/GameAccount'
import PlayerAvatar from '@/components/common/PlayerAvatar'

/**
 * Le compte, le même sur chaque page : sans compte, « Connexion » ; avec, son avatar
 * cerclé de la couleur vive (classe `.iozy-avatar` d'IozyKit). Les deux mènent au Profil.
 */
export default function AccountLink() {
  const account = useAccount()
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
      <PlayerAvatar avatar={account.avatar} name={account.pseudo} look={account.look} />
    </Link>
  ) : (
    <Link to="/profil" className="iozy-compte" data-testid="account-link">
      Connexion
    </Link>
  )
}
