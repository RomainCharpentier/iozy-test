import { useEffect } from 'react'
import { Users } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import PlayersPanel from '@/pages/UsersPage/PlayersPanel'
import { useAccount } from '@/lib/account/GameAccount'

/** `/utilisateurs` : les comptes du jeu et leur rôle, pour un compte admin seulement. */
export default function UsersPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Utilisateurs · IozyTest'
  }, [])
  if (!account?.admin) {
    return <EmptyState icon={Users} title="Réservé aux administrateurs" />
  }
  return <PlayersPanel />
}
