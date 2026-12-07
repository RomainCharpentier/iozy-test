import { useEffect } from 'react'
import { Sparkles } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import AvatarLab from '@/pages/AvatarLabPage/AvatarLab'
import { useAccount } from '@/lib/account/GameAccount'

/** `/atelier-avatars` : les avatars chibi en préparation, pour un admin (ou en dev). */
export default function AvatarLabPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Atelier des avatars · IozyTest'
  }, [])
  if (!account?.admin && !import.meta.env.DEV) {
    return <EmptyState icon={Sparkles} title="Réservé aux administrateurs" />
  }
  return <AvatarLab />
}
