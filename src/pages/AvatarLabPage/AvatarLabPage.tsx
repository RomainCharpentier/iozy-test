import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import ds from '@/styles/shared/DesignSystem.module.scss'
import AvatarLab from '@/pages/AvatarLabPage/AvatarLab'
import { useAccount } from '@/lib/account/GameAccount'

/** `/atelier-avatars` : les avatars chibi en préparation, pour un admin (ou en dev). */
export default function AvatarLabPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Atelier des avatars · IozyTest'
  }, [])
  if (!account?.admin && !import.meta.env.DEV) {
    return (
      <EmptyState
        icon={Sparkles}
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
  return <AvatarLab />
}
