import styles from '@/pages/RoomCreatorPage/ui/RoomInvitePanel.module.scss'
import type { ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Maximize2, X } from 'lucide-react'
import InviteQr from '@/components/common/InviteQr'
import SectionHeader from '@/components/common/SectionHeader'

interface RoomInvitePanelProps {
  roomCode: string
  shareLink: string
  /** Le lien en clair, à sélectionner : seulement quand la copie a échoué (http sur le réseau local) */
  showLink?: boolean
  /** Place pour « Ouvrir l'écran de salon » (phase 6) */
  extra?: ReactNode
}

/**
 * « Inviter » (UX-02), à droite du salon : le QR qui mène à la page d'invitation, en grand à
 * la demande pour qu'on le scanne depuis le canapé. Le code et « Copier le lien » sont sur la
 * scène (le code ne s'écrit qu'une fois, UX-19).
 */
export default function RoomInvitePanel({
  roomCode,
  shareLink,
  showLink = false,
  extra,
}: RoomInvitePanelProps) {
  return (
    <section className={`iozy-verre ${styles.panel}`} aria-labelledby="room-invite-title">
      <SectionHeader
        className={styles.header}
        title={<span id="room-invite-title">Inviter</span>}
      />
      <InviteQr value={shareLink} />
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
            <Dialog.Close asChild>
              <button type="button" className={styles.qrClose} aria-label="Fermer">
                <X size={22} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {showLink && (
        <input
          id="room-share-link"
          className={`iozy-field ${styles.link}`}
          value={shareLink}
          readOnly
          aria-label="Lien d’invitation"
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      {extra}
    </section>
  )
}
