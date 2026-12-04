import styles from '@/pages/RoomCreatorPage/ui/RoomInvitePanel.module.scss'
import type { ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import InviteQr from '@/components/common/InviteQr'

interface RoomInvitePanelProps {
  roomCode: string
  shareLink: string
  copied: boolean
  onCopyLink: () => void
  /** Place pour « Ouvrir l'écran de salon » (phase 6) */
  extra?: ReactNode
}

/**
 * « Inviter » (UX-02), première colonne du salon : le code en grand, lisible de loin,
 * le QR qui mène à la page d'invitation, le lien à copier.
 */
export default function RoomInvitePanel({
  roomCode,
  shareLink,
  copied,
  onCopyLink,
  extra,
}: RoomInvitePanelProps) {
  return (
    <section className={`iozy-verre ${styles.panel}`} aria-labelledby="room-invite-title">
      <h2 id="room-invite-title" className={styles.title}>
        Inviter
      </h2>
      <p className={styles.codeLabel}>Code du salon</p>
      <p className={styles.code} aria-label={`Code du salon : ${roomCode.split('').join(' ')}`}>
        {roomCode}
      </p>
      <InviteQr value={shareLink} />
      <p className={styles.hint}>Scanne avec l’appareil photo du téléphone.</p>
      <button type="button" className="iozy-btn iozy-btn--secondary" onClick={onCopyLink}>
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {copied ? 'Lien copié' : 'Copier le lien'}
      </button>
      <input
        id="room-share-link"
        className={`iozy-field ${styles.link}`}
        value={shareLink}
        readOnly
        aria-label="Lien d’invitation"
        onFocus={(e) => e.currentTarget.select()}
      />
      {extra}
    </section>
  )
}
