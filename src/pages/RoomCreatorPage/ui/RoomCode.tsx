import styles from '@/pages/RoomCreatorPage/ui/RoomCode.module.scss'
import type { ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Copy, QrCode, X } from 'lucide-react'
import InviteQr from '@/components/common/InviteQr'

interface RoomCodeProps {
  roomCode: string
  shareLink: string
  copied: boolean
  onCopy: () => void
  /** Le lien en clair, à sélectionner : seulement quand la copie a échoué (http sur le réseau local) */
  showLink?: boolean
  /** Après le QR (« Enregistrer ») */
  action?: ReactNode
}

/**
 * Le code du salon, en haut de la scène : à lire, à copier (le lien) ou à scanner. Le QR
 * s'ouvre en plein écran, pour être visé depuis le canapé (UX-19).
 */
export default function RoomCode({
  roomCode,
  shareLink,
  copied,
  onCopy,
  showLink = false,
  action,
}: RoomCodeProps) {
  const copyLabel = copied ? 'Lien copié' : 'Copier le lien'
  return (
    <div className={styles.bar}>
      <h1
        id="room-code"
        className={styles.code}
        aria-label={`Code du salon : ${roomCode.split('').join(' ')}`}
      >
        {roomCode}
      </h1>
      <button
        type="button"
        className={styles.button}
        onClick={onCopy}
        aria-label={copyLabel}
        title={copyLabel}
      >
        {copied ? (
          <Check size={18} strokeWidth={3} aria-hidden="true" />
        ) : (
          <Copy size={18} aria-hidden="true" />
        )}
      </button>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <button
            type="button"
            className={styles.button}
            aria-label="Afficher le QR en grand"
            title="Afficher le QR en grand"
          >
            <QrCode size={18} aria-hidden="true" />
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
      {action}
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
    </div>
  )
}
