import styles from '@/pages/RoomCreatorPage/ui/RoomInvitePanel.module.scss'
import type { ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Copy, Maximize2, X } from 'lucide-react'
import InviteQr from '@/components/common/InviteQr'
import SectionHeader from '@/components/common/SectionHeader'

interface RoomInvitePanelProps {
  roomCode: string
  shareLink: string
  copied: boolean
  onCopyLink: () => void
  /** Place pour « Ouvrir l'écran de salon » (phase 6) */
  extra?: ReactNode
}

/**
 * « Inviter » (UX-02), première colonne du salon : le code en grand, lisible de loin
 * (le seul endroit où il s'écrit, UX-19), le QR qui mène à la page d'invitation, en
 * grand à la demande pour qu'on le scanne depuis le canapé, et le lien à copier.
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
      <SectionHeader
        className={styles.header}
        title={<span id="room-invite-title">Inviter</span>}
      />
      <p className={styles.codeLabel}>Code du salon</p>
      <p className={styles.code} aria-label={`Code du salon : ${roomCode.split('').join(' ')}`}>
        {roomCode}
      </p>
      <InviteQr value={shareLink} />
      <p className={styles.hint}>Scanne avec l’appareil photo du téléphone.</p>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <button type="button" className="iozy-btn iozy-btn--ghost">
            <Maximize2 size={16} aria-hidden="true" />
            Afficher le QR en grand
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.qrOverlay} />
          <Dialog.Content className={styles.qrDialog} aria-describedby={undefined}>
            <Dialog.Title className={styles.qrTitle}>
              Salon <span className={styles.qrCode}>{roomCode}</span>
            </Dialog.Title>
            <InviteQr value={shareLink} size={480} />
            <p className={styles.hint}>Scanne avec l’appareil photo du téléphone.</p>
            <Dialog.Close asChild>
              <button type="button" className={styles.qrClose} aria-label="Fermer">
                <X size={22} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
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
