import styles from '@/components/account/FriendAction.module.scss'
import type { Friend } from '@/services/accountService'
import { soundManager } from '@/utils/sounds'

interface FriendActionProps {
  friend: Friend
  disabled: boolean
  onJoin: (code: string) => void
  onInvite: (pseudo: string) => void
}

/** Ce qu'on fait avec un ami : le rejoindre où il joue, sinon l'inviter */
export default function FriendAction({ friend, disabled, onJoin, onInvite }: FriendActionProps) {
  const { room, pseudo } = friend
  if (!friend.mutual) return null
  return room ? (
    <button
      type="button"
      className={styles.action}
      data-main
      disabled={room.full}
      onClick={() => {
        soundManager.play('enter')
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
        soundManager.play('send')
        onInvite(pseudo)
      }}
      aria-label={`Inviter ${pseudo}`}
    >
      Inviter
    </button>
  )
}
