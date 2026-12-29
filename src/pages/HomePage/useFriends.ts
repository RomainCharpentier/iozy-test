import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAccount } from '@/lib/account/GameAccount'
import { accountErrorOf, loadFriends, type FriendsView } from '@/services/accountService'
import { PUBLIC_ROOMS_REFRESH_MS } from '@/services/roomService'

/** Les amis du compte, relus toutes les 10 s quand l'onglet est visible ; null sans compte */
export function useFriends() {
  const account = useAccount()
  const navigate = useNavigate()
  const [view, setView] = useState<FriendsView | null>(null)
  const [busy, setBusy] = useState(false)
  /** Les salons dont l'invitation est déjà annoncée */
  const announced = useRef(new Set<string>())

  useEffect(() => {
    if (!account) {
      setView(null)
      return
    }
    let alive = true
    const read = () =>
      loadFriends().then((next) => {
        if (!alive || !next) return
        setView(next)
        for (const { invited, room, pseudo } of next.friends) {
          if (!invited || !room || room.full || announced.current.has(room.code)) continue
          announced.current.add(room.code)
          toast(`${pseudo} t’invite à jouer`, {
            duration: 20_000,
            action: { label: 'Rejoindre', onClick: () => navigate(`/rejoindre/${room.code}`) },
          })
        }
      })
    read()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') read()
    }, PUBLIC_ROOMS_REFRESH_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [account, navigate])

  const run = async (action: () => Promise<FriendsView>) => {
    setBusy(true)
    try {
      setView(await action())
      return true
    } catch (error) {
      toast.error(accountErrorOf(error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  return { view, busy, run }
}
