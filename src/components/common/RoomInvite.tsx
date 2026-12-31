import styles from '@/components/common/RoomInvite.module.scss'
import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Link2, X } from 'lucide-react'
import { toast } from 'sonner'
import InviteQr from '@/components/common/InviteQr'
import { soundManager } from '@/utils/sounds'

/**
 * Inviter, à droite de la scène du salon : le QR (en grand d'un clic, pour être visé depuis le
 * canapé, UX-19), le code à dicter, le lien à copier.
 */
export default function RoomInvite({
  roomCode,
  shareLink,
}: {
  roomCode: string
  shareLink: string
}) {
  const [copied, setCopied] = useState(false)
  // Le lien en clair, à sélectionner : seulement quand la copie a échoué (http sur le réseau local)
  const [showLink, setShowLink] = useState(false)

  const copy = async () => {
    try {
      // Hors contexte sécurisé (http sur le réseau local), navigator.clipboard n'existe pas
      if (!navigator.clipboard?.writeText) {
        throw new Error('Presse-papiers indisponible')
      }
      await navigator.clipboard.writeText(shareLink)
      setCopied(true)
      soundManager.play('copied')
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Erreur lors de la copie:', err)
      toast.error("Copie impossible : sélectionne le lien d'invitation", {
        description: shareLink,
        duration: 15000,
      })
      // Le champ apparaît et prend le focus (autoFocus) ; s'il est déjà là, on l'y remet
      setShowLink(true)
      document.getElementById('room-share-link')?.focus()
    }
  }

  return (
    <div className={styles.invite}>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <button
            type="button"
            className={styles.qr}
            aria-label="Afficher le QR en grand"
            title="Afficher le QR en grand"
          >
            <InviteQr value={shareLink} size={118} />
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
      <div className={styles.text}>
        <span className={styles.label}>Inviter</span>
        <h1
          id="room-code"
          className={styles.code}
          aria-label={`Code du salon : ${roomCode.split('').join(' ')}`}
        >
          {roomCode}
        </h1>
        <button type="button" className={styles.copy} onClick={copy}>
          {copied ? (
            <Check size={17} strokeWidth={3} aria-hidden="true" />
          ) : (
            <Link2 size={17} aria-hidden="true" />
          )}
          {copied ? 'Lien copié' : 'Copier le lien'}
        </button>
      </div>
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
