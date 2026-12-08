import { useEffect } from 'react'
import { Shirt } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import SkinWorkshop from '@/pages/SkinWorkshopPage/SkinWorkshop'
import { useAccount } from '@/lib/account/GameAccount'

/** `/atelier-skins` : faire un skin avec ChatGPT et le découper dans l'app, pour un compte admin. */
export default function SkinWorkshopPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Atelier des skins · IozyTest'
  }, [])
  if (!account?.admin) return <EmptyState icon={Shirt} title="Réservé aux administrateurs" />
  return <SkinWorkshop />
}
