import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Shirt } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import ds from '@/styles/shared/DesignSystem.module.scss'
import SkinWorkshop from '@/pages/SkinWorkshopPage/SkinWorkshop'
import { useAccount } from '@/lib/account/GameAccount'

/** `/atelier-skins` : faire un skin avec ChatGPT et le découper dans l'app, pour un compte admin. */
export default function SkinWorkshopPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Atelier des skins · IozyTest'
  }, [])
  if (!account?.admin)
    return (
      <EmptyState
        icon={Shirt}
        title="Réservé aux administrateurs"
        detail="Connecte-toi avec un compte admin pour ouvrir cette page."
        action={
          <Link to="/profil" className={`${ds.btn} ${ds.btnPrimary}`}>
            Se connecter
          </Link>
        }
      />
    )
  return <SkinWorkshop />
}
