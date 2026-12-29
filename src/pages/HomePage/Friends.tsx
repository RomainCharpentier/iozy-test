import styles from '@/pages/HomePage/Friends.module.scss'
import { useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, UserPlus, X } from 'lucide-react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { soundManager } from '@/utils/sounds'
import { addFriend, removeFriend, type Friend, type FriendsView } from '@/services/accountService'
import { useReturnFocus } from '@/hooks/useReturnFocus'

type State = 'waiting' | 'playing' | 'idle'

function statusOf(friend: Friend): { text: string; state: State } {
  if (!friend.mutual) return { text: 'Demande envoyée', state: 'idle' }
  if (!friend.room) return { text: `Niveau ${friend.level}`, state: 'idle' }
  const n = friend.room.players
  if (friend.room.phase === 'playing') return { text: `En partie · ${n} joueurs`, state: 'playing' }
  return { text: `Dans son salon · ${n} joueur${n > 1 ? 's' : ''}`, state: 'waiting' }
}

interface FriendActionProps {
  friend: Friend
  disabled: boolean
  onJoin: (code: string) => void
  onInvite: (pseudo: string) => void
}

/** Ce qu'on fait avec un ami : le rejoindre où il joue, sinon l'inviter */
export function FriendAction({ friend, disabled, onJoin, onInvite }: FriendActionProps) {
  const { room, pseudo } = friend
  if (!friend.mutual) return null
  return room ? (
    <button
      type="button"
      className={styles.action}
      data-join
      disabled={room.full}
      onClick={() => {
        soundManager.playClick()
        onJoin(room.code)
      }}
      aria-label={room.full ? `Salon de ${pseudo} complet` : `Rejoindre ${pseudo}`}
    >
      {room.full ? 'Complet' : 'Rejoindre'}
    </button>
  ) : (
    <button
      type="button"
      className={styles.action}
      disabled={disabled}
      onClick={() => {
        soundManager.playClick()
        onInvite(pseudo)
      }}
      aria-label={`Inviter ${pseudo}`}
    >
      Inviter
    </button>
  )
}

interface FriendsProps extends Omit<FriendActionProps, 'friend'> {
  view: FriendsView | null
  busy: boolean
  run: (action: () => Promise<FriendsView>) => Promise<boolean>
  onClose: () => void
}

/** Tous les amis : demandes reçues, qui joue, ajouter, retirer */
export default function Friends({ view, busy, run, onClose, ...actions }: FriendsProps) {
  const [pseudo, setPseudo] = useState('')
  const returnFocus = useReturnFocus()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const name = pseudo.trim()
    if (!name) return
    soundManager.playClick()
    if (await run(() => addFriend(name))) setPseudo('')
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.dialog}
          aria-describedby={undefined}
          data-testid="friends"
          {...returnFocus}
        >
          <header className={styles.header}>
            <Dialog.Title className={styles.title}>Amis</Dialog.Title>
            <Dialog.Close className={styles.icon} aria-label="Fermer">
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </header>
          <form className={styles.form} onSubmit={submit}>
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
              className="iozy-btn iozy-btn--secondary"
              disabled={busy || !pseudo.trim()}
              aria-label="Ajouter un ami"
            >
              <UserPlus size={17} aria-hidden="true" />
              Ajouter
            </button>
          </form>
          <ul className={styles.list}>
            {view?.requests.map((request) => (
              <li
                key={`r-${request.pseudo}`}
                className={styles.friend}
                data-testid="friend-request"
              >
                <PlayerAvatar className={styles.head} look={request.look} />
                <span className={styles.who}>
                  <span className={styles.name}>{request.pseudo}</span>
                  <span className={styles.meta}>Veut être ton ami</span>
                </span>
                <button
                  type="button"
                  className={styles.action}
                  disabled={busy}
                  onClick={() => run(() => addFriend(request.pseudo))}
                  aria-label={`Accepter ${request.pseudo}`}
                >
                  <Check size={14} aria-hidden="true" />
                  Accepter
                </button>
              </li>
            ))}
            {view?.friends.map((friend) => {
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
                  <FriendAction friend={friend} {...actions} />
                  <button
                    type="button"
                    className={styles.icon}
                    disabled={busy}
                    onClick={() => run(() => removeFriend(friend.pseudo))}
                    aria-label={`Retirer ${friend.pseudo}`}
                    title="Retirer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
