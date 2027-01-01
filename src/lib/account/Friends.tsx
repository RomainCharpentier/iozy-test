import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAccount } from '@/lib/account/GameAccount'
import { useGameState } from '@/lib/game/GameContext'
import { accountErrorOf, loadFriends, type FriendsView } from '@/services/accountService'
import { PUBLIC_ROOMS_REFRESH_MS } from '@/services/roomService'

/** Hors de l'accueil et de la page Amis, une invitation peut attendre un peu */
const AWAY_REFRESH_MS = 30_000

interface Friends {
  /** null sans compte, ou tant que le serveur n'a pas répondu */
  view: FriendsView | null
  /** Le serveur n'a pas répondu */
  failed: boolean
  busy: boolean
  retry: () => void
  /** Une action sur les amis ; faux si elle a échoué (et l'a dit) */
  run: (action: () => Promise<FriendsView>) => Promise<boolean>
}

const FriendsContext = createContext<Friends>({
  view: null,
  failed: false,
  busy: false,
  retry: () => {},
  run: async () => false,
})

export const useFriends = () => useContext(FriendsContext)

/**
 * Les amis du compte, lus pour tout le site (accueil, page Amis, pastille du menu), onglet
 * visible ; jamais pendant une partie. Une invitation s'annonce une fois par salon.
 */
export function FriendsProvider({ children }: { children: ReactNode }) {
  const account = useAccount()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { gameState } = useGameState()
  const [view, setView] = useState<FriendsView | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  /** Les salons dont l'invitation est déjà annoncée */
  const announced = useRef(new Set<string>())
  /** Compte les actions : une lecture partie avant l'une d'elles est périmée */
  const actions = useRef(0)

  const signedIn = account !== null
  const pseudo = account?.pseudo
  const paused =
    pathname === '/ecran' || (pathname.startsWith('/salon/') && gameState?.stage === 'game')
  const period =
    pathname === '/' || pathname === '/amis' ? PUBLIC_ROOMS_REFRESH_MS : AWAY_REFRESH_MS

  // Un autre compte : rien de l'ancien ne reste à l'écran
  useEffect(() => {
    setView(null)
    setFailed(false)
    announced.current.clear()
  }, [pseudo])

  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  useEffect(() => {
    if (!signedIn || paused) return
    let alive = true
    const read = () => {
      const before = actions.current
      return loadFriends().then((next) => {
        if (!alive || before !== actions.current) return
        setFailed(!next)
        if (!next) return
        setView(next)
        for (const { invited, room, pseudo: friend } of next.friends) {
          if (!invited || !room || room.full || announced.current.has(room.code)) continue
          announced.current.add(room.code)
          toast(`${friend} t’invite à jouer`, {
            id: `invite-${room.code}`,
            duration: 20_000,
            action: {
              label: 'Rejoindre',
              onClick: () => navigateRef.current(`/rejoindre/${room.code}`),
            },
          })
        }
      })
    }
    void read()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void read()
    }, period)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [signedIn, pseudo, paused, period, attempt])

  // Entré dans un salon ou en partie : l'invitation affichée couvrirait « Quitter » au téléphone
  useEffect(() => {
    if (paused || /^\/(rejoindre|salon)\//.test(pathname)) {
      announced.current.forEach((code) => toast.dismiss(`invite-${code}`))
    }
  }, [paused, pathname])

  const retry = () => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }

  const run = async (action: () => Promise<FriendsView>) => {
    setBusy(true)
    actions.current++
    try {
      const next = await action()
      actions.current++
      setView(next)
      return true
    } catch (error) {
      toast.error(accountErrorOf(error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <FriendsContext.Provider value={{ view, failed, busy, retry, run }}>
      {children}
    </FriendsContext.Provider>
  )
}
