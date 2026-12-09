import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import ds from '@/styles/shared/DesignSystem.module.scss'
import PlayersPanel from '@/pages/UsersPage/PlayersPanel'
import { useAccount } from '@/lib/account/GameAccount'

/** `/utilisateurs` : les comptes du jeu et leur rôle, pour un compte admin seulement. */
export default function UsersPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Utilisateurs · IozyTest'
  }, [])
  if (!account?.admin) {
    return (
      <EmptyState
        icon={Users}
        title="Réservé aux administrateurs"
        detail="Connecte-toi avec un compte admin pour ouvrir cette page."
        action={
          <Link to="/profil" className={`${ds.btn} ${ds.btnPrimary}`}>
            Se connecter
          </Link>
        }
      />
    )
  }
  return <PlayersPanel />
}
