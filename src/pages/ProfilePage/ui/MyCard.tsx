import { useEffect, useState } from 'react'
import PlayerCard from '@/pages/ProfilePage/ui/PlayerCard'
import { useAccount } from '@/lib/account/GameAccount'
import { loadProgress, type AccountProgress } from '@/services/accountService'
import { settingsService } from '@/services/settingsService'

/** Le nom du joueur de cet appareil : celui du compte, sinon le dernier donné, sinon « Invité » */
export const playerNameOf = (account: { pseudo: string } | null) =>
  account?.pseudo || settingsService.getSetting('username').trim() || 'Invité'

/** La carte du joueur hors du Profil (une soirée, les Réglages) : elle lit seule son niveau */
export default function MyCard({ result }: { result?: { label: string; points: string } | null }) {
  const account = useAccount()
  const [progress, setProgress] = useState<AccountProgress | null>(null)

  useEffect(() => {
    setProgress(null)
    if (!account) return
    let alive = true
    // Serveur muet : la carte reste, sans l'anneau du niveau
    loadProgress().then(
      (next) => alive && setProgress(next),
      () => undefined
    )
    return () => {
      alive = false
    }
  }, [account])

  return (
    <PlayerCard
      name={playerNameOf(account)}
      look={{
        bg: account?.look?.bg ?? 'aucun',
        effect: progress?.look.effect,
        title: account?.look?.title,
        chibi: account?.look?.chibi,
      }}
      progress={progress}
      result={result}
    />
  )
}
