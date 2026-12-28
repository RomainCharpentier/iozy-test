import { useState, type ReactNode } from 'react'
import { LogOut, UserPlus, Users } from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { copyInviteLink } from '@/lib/game/invite'
import { soundManager } from '@/utils/sounds'
import styles from '@/components/layout/RoomChip.module.scss'

/** La pastille du salon, dans l'en-tête : ce que contient `children`, puis la sortie */
export function RoomChipFrame({
  children,
  quitLabel = 'Quitter le salon',
  confirm,
  onQuit,
}: {
  children: ReactNode
  quitLabel?: string
  /** Une phrase à confirmer avant de sortir ; sans elle, la sortie est immédiate */
  confirm?: string
  onQuit: () => void
}) {
  const [asking, setAsking] = useState(false)
  return (
    <div className={styles.chip} role="region" aria-label="Ton salon" data-testid="room-chip">
      {children}
      <button
        type="button"
        className={styles.quit}
        aria-label={quitLabel}
        title={quitLabel}
        data-testid="quit-button"
        onClick={() => {
          soundManager.playClick()
          if (confirm) setAsking(true)
          else onQuit()
        }}
      >
        <LogOut size={17} aria-hidden="true" />
      </button>
      <ConfirmDialog
        isOpen={asking}
        title={`${quitLabel} ?`}
        message={confirm ?? ''}
        confirmText="Quitter"
        cancelText="Rester"
        variant="warning"
        onConfirm={() => {
          setAsking(false)
          onQuit()
        }}
        onCancel={() => setAsking(false)}
      />
    </div>
  )
}

/** Dans le salon et en partie : combien on est, le code (le toucher copie le lien), sortir */
export default function RoomChip({
  code,
  count,
  inviteLink,
  ...frame
}: {
  code: string
  count: number
  /** Absent en solo : personne ne peut entrer */
  inviteLink?: string | null
  quitLabel?: string
  confirm?: string
  onQuit: () => void
}) {
  return (
    <RoomChipFrame {...frame}>
      <span className={styles.count} title={`${count} joueur${count > 1 ? 's' : ''}`}>
        <Users size={16} aria-hidden="true" />
        {count}
        <span className="iozy-sr-only"> joueur{count > 1 ? 's' : ''}</span>
      </span>
      {inviteLink && (
        <button
          type="button"
          className={styles.invite}
          aria-label="Copier le lien du salon pour inviter des joueurs"
          title="Copier le lien du salon pour inviter des joueurs"
          data-testid="invite-button"
          onClick={() => void copyInviteLink(inviteLink)}
        >
          <span className={styles.code}>{code}</span>
          <UserPlus size={17} aria-hidden="true" className={styles.inviteIcon} />
        </button>
      )}
    </RoomChipFrame>
  )
}
