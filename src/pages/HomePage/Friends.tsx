import styles from '@/pages/HomePage/Friends.module.scss'
import { sceneRowStyles as row } from '@/components/common/SceneRow'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, Gift, Lock, Star, UserPlus, Users, X } from 'lucide-react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { soundManager } from '@/utils/sounds'
import { useAccount } from '@/lib/account/GameAccount'
import {
  accountErrorOf,
  addFriend,
  loadFriends,
  removeFriend,
  type Friend,
  type FriendsView,
} from '@/services/accountService'
import { PUBLIC_ROOMS_REFRESH_MS } from '@/pages/HomePage/PublicRooms'

type State = 'waiting' | 'playing' | 'idle'

function statusOf(friend: Friend): { text: string; state: State } {
  if (!friend.mutual) return { text: 'Demande envoyée', state: 'idle' }
  if (!friend.room) return { text: `Niveau ${friend.level}`, state: 'idle' }
  if (friend.room.phase === 'playing') {
    return { text: `En partie · ${friend.room.players} joueurs`, state: 'playing' }
  }
  const n = friend.room.players
  return { text: `Dans son salon · ${n} joueur${n > 1 ? 's' : ''}`, state: 'waiting' }
}

/** Ce qu'un compte ouvre, verrouillé pour l'« Invité » */
const PERKS = [
  { label: 'Amis', Icon: Users },
  { label: 'Paquets', Icon: Gift },
  { label: 'Succès', Icon: Star },
]

/** Sans compte (accueil 4b) : l'« Invité », ce qu'un compte ouvre, créer ou se connecter */
function GuestCard() {
  return (
    <section className={styles.panel} aria-labelledby="guest-title" data-testid="guest-card">
      <div className={styles.guest}>
        <PlayerAvatar className={styles.guestHead} look={null} />
        <h2 id="guest-title" className={styles.guestName}>
          Invité
        </h2>
      </div>
      <ul className={styles.perks}>
        {PERKS.map(({ label, Icon }) => (
          <li key={label} className={styles.perk}>
            <Icon size={15} aria-hidden="true" />
            {label}
            <Lock size={11} aria-label="verrouillé" />
          </li>
        ))}
      </ul>
      <Link to="/profil" className={`${row.pill} ${styles.wide}`}>
        Créer un compte
      </Link>
      <Link to="/profil" className={styles.secondary}>
        Se connecter
      </Link>
    </section>
  )
}

/**
 * Les amis (accueil, avec un compte) : deux comptes qui se sont ajoutés l'un l'autre se
 * voient en jeu et se rejoignent sans lien. Relu toutes les 10 s quand l'onglet est visible.
 * Sans compte, la carte de l'« Invité » à la place.
 */
export default function Friends() {
  const account = useAccount()
  const navigate = useNavigate()
  const [view, setView] = useState<FriendsView | null>(null)
  const [pseudo, setPseudo] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!account) return
    let alive = true
    const read = () =>
      loadFriends().then((next) => {
        if (alive && next) setView(next)
      })
    read()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') read()
    }, PUBLIC_ROOMS_REFRESH_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [account])

  if (!account) return <GuestCard />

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

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const name = pseudo.trim()
    if (!name) return
    soundManager.playClick()
    if (await run(() => addFriend(name))) setPseudo('')
  }

  const friends = view?.friends ?? []
  const requests = view?.requests ?? []
  // Ceux qui jouent d'abord : on les rejoint d'un geste
  const sorted = [...friends].sort((a, b) => Number(!!b.room) - Number(!!a.room))

  return (
    <section className={styles.panel} aria-labelledby="friends-title" data-testid="friends">
      <h2 id="friends-title" className={styles.title}>
        Amis
      </h2>

      {(requests.length > 0 || friends.length > 0) && (
        <ul className={styles.list}>
          {requests.map((request) => (
            <li key={`r-${request.pseudo}`} className={styles.friend} data-testid="friend-request">
              <PlayerAvatar className={styles.head} look={request.look} />
              <span className={styles.who}>
                <span className={styles.name}>{request.pseudo}</span>
                <span className={styles.meta}>Veut être ton ami</span>
              </span>
              <button
                type="button"
                className={row.pill}
                disabled={busy}
                onClick={() => run(() => addFriend(request.pseudo))}
              >
                <Check size={14} aria-hidden="true" />
                Accepter
              </button>
            </li>
          ))}
          {sorted.map((friend) => {
            const status = statusOf(friend)
            return (
              <li
                key={friend.pseudo}
                className={styles.friend}
                data-state={status.state}
                data-testid="friend"
              >
                <PlayerAvatar className={styles.head} look={friend.look} />
                <span className={styles.who}>
                  <span className={styles.name}>{friend.pseudo}</span>
                  <span className={styles.meta}>{status.text}</span>
                </span>
                {friend.room ? (
                  <button
                    type="button"
                    className={row.pill}
                    disabled={friend.room.full}
                    onClick={() => {
                      soundManager.playClick()
                      navigate(`/rejoindre/${friend.room!.code}`)
                    }}
                    aria-label={`Rejoindre ${friend.pseudo}`}
                  >
                    {friend.room.full ? 'Complet' : 'Rejoindre'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.remove}
                    disabled={busy}
                    onClick={() => run(() => removeFriend(friend.pseudo))}
                    aria-label={`Retirer ${friend.pseudo}`}
                    title="Retirer"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {friends.length === 0 && requests.length === 0 && (
        <div className={styles.slots} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}

      <form className={styles.form} onSubmit={submit}>
        <input
          className={styles.input}
          value={pseudo}
          onChange={(event) => setPseudo(event.target.value)}
          placeholder="Pseudo d’un ami"
          aria-label="Pseudo d’un ami"
          maxLength={20}
          autoComplete="off"
        />
        <button
          type="submit"
          className={styles.add}
          disabled={busy || !pseudo.trim()}
          aria-label="Ajouter un ami"
          title="Ajouter"
        >
          <UserPlus size={17} aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
