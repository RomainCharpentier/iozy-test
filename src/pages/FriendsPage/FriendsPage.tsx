import styles from '@/pages/FriendsPage/FriendsPage.module.scss'
import browse from '@/styles/shared/Browse.module.scss'
import action from '@/components/account/FriendAction.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, CloudOff, UserPlus, Users, X } from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import FriendAction from '@/components/account/FriendAction'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { useFriends } from '@/lib/account/Friends'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import { useCreateRoom } from '@/lib/game/useCreateRoom'
import { Evenings } from '@/pages/EveningsPage/EveningsPage'
import { addFriend, removeFriend, type Friend } from '@/services/accountService'

const EVENINGS = 6

function statusOf({ mutual, room, level }: Friend): string {
  if (!mutual) return 'Demande envoyée'
  if (!room) return `Niveau ${level}`
  const players = `${room.players} joueur${room.players > 1 ? 's' : ''}`
  return room.phase === 'playing' ? `En partie · ${players}` : `Dans son salon · ${players}`
}

/** `/amis` : les demandes reçues, les amis (ceux qui jouent d'abord), les dernières soirées. */
export default function FriendsPage() {
  const account = useAccount()
  useEffect(() => {
    document.title = 'Amis · IozyTest'
  }, [])

  return (
    <div className={browse.screen}>
      <header className={browse.head}>
        <h1 className={browse.title}>Amis</h1>
        {account && <AddFriend />}
      </header>
      <div className={styles.columns}>
        <section className={browse.panel} aria-label="Amis">
          {account ? <FriendList /> : <SignIn />}
        </section>
        <section className={browse.panel} aria-labelledby="friends-evenings">
          <h2 id="friends-evenings" className={browse.subtitle}>
            Nos soirées
            <Link to="/soirees" className={styles.all}>
              Tout voir
            </Link>
          </h2>
          <Evenings limit={EVENINGS} />
        </section>
      </div>
    </div>
  )
}

function SignIn() {
  const state = useProfileLink(true)
  return (
    <EmptyState
      plain
      icon={Users}
      title="Retrouve tes amis avec un compte"
      action={
        <Link to="/profil" state={state} className={`${ds.btn} ${ds.btnPrimary}`}>
          Connexion
        </Link>
      }
    />
  )
}

function AddFriend() {
  const { busy, run } = useFriends()
  const [pseudo, setPseudo] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const name = pseudo.trim()
    if (name && (await run(() => addFriend(name)))) setPseudo('')
  }
  return (
    <form className={styles.add} onSubmit={submit}>
      <input
        className="iozy-field"
        value={pseudo}
        onChange={(event) => setPseudo(event.target.value)}
        placeholder="Pseudo d’un ami"
        aria-label="Pseudo d’un ami"
        maxLength={20}
        autoComplete="off"
      />
      <button
        type="submit"
        className={`${ds.btn} ${ds.btnSecondary}`}
        disabled={busy || !pseudo.trim()}
        aria-label="Ajouter un ami"
      >
        <UserPlus size={18} aria-hidden="true" />
        Ajouter
      </button>
    </form>
  )
}

function FriendList() {
  const { view, failed, busy, retry, run } = useFriends()
  const navigate = useNavigate()
  const { invite, isPreparing, sheet } = useCreateRoom(false)
  const [leaving, setLeaving] = useState<string | null>(null)

  if (!view) {
    return failed ? (
      <EmptyState
        plain
        icon={CloudOff}
        title="Tes amis ne répondent pas"
        action={
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={retry}>
            Réessayer
          </button>
        }
      />
    ) : (
      <div role="status" aria-busy="true">
        <span className="iozy-sr-only">Chargement de tes amis…</span>
        <div aria-hidden="true" className={`iozy-skeleton ${styles.skeleton}`} />
      </div>
    )
  }
  if (view.friends.length + view.requests.length === 0) {
    return <EmptyState plain icon={Users} title="Pas encore d’ami" />
  }

  return (
    <>
      <ul className={styles.list}>
        {view.requests.map(({ pseudo, look }) => (
          <li key={`r-${pseudo}`} className={styles.friend} data-testid="friend-request">
            <PlayerAvatar className={styles.face} look={look} />
            <span className={styles.who}>
              <b>{pseudo}</b>
              <small>Veut être ton ami</small>
            </span>
            <button
              type="button"
              className={styles.icon}
              disabled={busy}
              onClick={() => run(() => removeFriend(pseudo))}
              aria-label={`Refuser ${pseudo}`}
              title="Refuser"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={action.action}
              data-main
              disabled={busy}
              onClick={() => run(() => addFriend(pseudo))}
              aria-label={`Accepter ${pseudo}`}
            >
              <Check size={16} strokeWidth={3} aria-hidden="true" />
              Accepter
            </button>
          </li>
        ))}
        {view.friends.map((friend) => (
          <li
            key={friend.pseudo}
            className={styles.friend}
            data-playing={friend.room ? true : undefined}
            data-testid="friend"
          >
            <PlayerAvatar className={styles.face} look={friend.look} />
            <span className={styles.who}>
              <b>{friend.pseudo}</b>
              <small>{statusOf(friend)}</small>
            </span>
            <FriendAction
              friend={friend}
              disabled={isPreparing}
              onJoin={(code) => navigate(`/rejoindre/${code}`)}
              onInvite={invite}
            />
            <button
              type="button"
              className={styles.icon}
              disabled={busy}
              onClick={() =>
                friend.mutual
                  ? setLeaving(friend.pseudo)
                  : void run(() => removeFriend(friend.pseudo))
              }
              aria-label={
                friend.mutual ? `Retirer ${friend.pseudo}` : `Annuler la demande à ${friend.pseudo}`
              }
              title={friend.mutual ? 'Retirer' : 'Annuler la demande'}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {/* Le lien se coupe des deux côtés : le refaire demande l'accord de l'autre */}
      <ConfirmDialog
        isOpen={leaving !== null}
        title="Retirer un ami"
        message={`${leaving} ne sera plus dans tes amis, ni toi dans les siens.`}
        confirmText="Retirer"
        onConfirm={() => {
          if (leaving) void run(() => removeFriend(leaving))
          setLeaving(null)
        }}
        onCancel={() => setLeaving(null)}
      />
      {sheet}
    </>
  )
}
