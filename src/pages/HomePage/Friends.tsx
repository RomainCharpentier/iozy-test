import styles from '@/pages/HomePage/PublicRooms.module.scss'
import own from '@/pages/HomePage/Friends.module.scss'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, UserPlus, UserRound, X } from 'lucide-react'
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

function statusOf(friend: Friend): string {
  if (!friend.mutual) return 'Demande envoyée'
  if (!friend.room) return `Niveau ${friend.level}`
  if (friend.room.phase === 'playing') return `En partie · ${friend.room.players} joueurs`
  return `Dans son salon · ${friend.room.players} joueur${friend.room.players > 1 ? 's' : ''}`
}

/**
 * Les amis (accueil, avec un compte) : deux comptes qui se sont ajoutés l'un l'autre se
 * voient en jeu et se rejoignent sans lien. Relu toutes les 10 s quand l'onglet est visible.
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

  if (!account) return null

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
  const playing = friends.filter((f) => f.room).length

  return (
    <section
      className={`iozy-verre ${styles.panel}`}
      aria-labelledby="friends-title"
      data-testid="friends"
    >
      <header className={styles.header}>
        <div>
          <h2 id="friends-title" className={styles.title}>
            <UserRound size={18} aria-hidden="true" />
            Amis
          </h2>
          {playing > 0 && (
            <p className={styles.subtitle} role="status">
              {playing} en jeu
            </p>
          )}
        </div>
      </header>

      {(requests.length > 0 || friends.length > 0) && (
        <ul className={styles.list}>
          {requests.map((request) => (
            <li key={`r-${request.pseudo}`} className={styles.row} data-testid="friend-request">
              <PlayerAvatar className={styles.avatar} look={request.look} />
              <div className={styles.info}>
                <span className={styles.name}>{request.pseudo}</span>
                <span className={styles.meta}>Veut être ton ami</span>
              </div>
              <button
                type="button"
                className={styles.join}
                disabled={busy}
                onClick={() => run(() => addFriend(request.pseudo))}
              >
                <Check size={16} aria-hidden="true" className={own.icon} />
                Accepter
              </button>
            </li>
          ))}
          {friends.map((friend) => (
            <li key={friend.pseudo} className={styles.row} data-testid="friend">
              <PlayerAvatar className={styles.avatar} look={friend.look} />
              <div className={styles.info}>
                <span className={styles.name}>{friend.pseudo}</span>
                <span className={`${styles.meta} ${friend.room ? own.live : ''}`}>
                  {statusOf(friend)}
                </span>
              </div>
              {friend.room ? (
                <button
                  type="button"
                  className={styles.join}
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
                  className={own.remove}
                  disabled={busy}
                  onClick={() => run(() => removeFriend(friend.pseudo))}
                  aria-label={`Retirer ${friend.pseudo}`}
                  title="Retirer"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className={own.form} onSubmit={submit}>
        <input
          className={own.input}
          value={pseudo}
          onChange={(event) => setPseudo(event.target.value)}
          placeholder="Pseudo"
          aria-label="Pseudo d’un ami"
          maxLength={20}
          autoComplete="off"
        />
        <button
          type="submit"
          className={own.add}
          disabled={busy || !pseudo.trim()}
          aria-label="Ajouter un ami"
          title="Ajouter"
        >
          <UserPlus size={18} aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
