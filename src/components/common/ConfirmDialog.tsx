import { AlertTriangle, Info, X } from 'lucide-react'
import styles from '@/components/common/ConfirmDialog.module.scss'
import * as Dialog from '@radix-ui/react-dialog'
import { useReturnFocus } from '@/hooks/useReturnFocus'

interface ConfirmDialogProps {
  isOpen: boolean
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  onCancel: () => void
  /** `danger` (défaut) pour toute action destructive : une seule couleur, celle de l'erreur.
   *  `warning` est gardé pour les anciens appels et se dessine comme `danger`.
   *  `info` pour une confirmation sans perte (bouton d'action rose). */
  variant?: 'danger' | 'warning' | 'info'
}

/** Sortir, effacer, ou simplement accepter */
const CONFIRM_SOUND = { danger: 'delete', warning: 'leave', info: 'confirm' }

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirmer',
  cancelText = 'Annuler',
  onConfirm,
  onCancel,
  variant = 'danger',
}: ConfirmDialogProps) {
  const returnFocus = useReturnFocus()
  const tone = variant === 'info' ? 'Info' : 'Danger'
  const Icon = tone === 'Info' ? Info : AlertTriangle
  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.dialog}
          {...returnFocus}
          onEscapeKeyDown={onCancel}
          onInteractOutside={onCancel}
        >
          <div className={styles.header}>
            {title && <Dialog.Title className={styles.title}>{title}</Dialog.Title>}
            <Dialog.Close asChild>
              <button type="button" className={styles.close} aria-label="Fermer">
                <X size={18} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <div className={styles.body}>
            <div className={`${styles.icon} ${styles[`icon${tone}`]}`} aria-hidden="true">
              <Icon size={28} />
            </div>
            <Dialog.Description className={styles.message}>{message}</Dialog.Description>
          </div>
          <div className={styles.actions}>
            <Dialog.Close asChild>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonCancel}`}
                data-sound="close"
                onClick={onCancel}
              >
                {cancelText}
              </button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className={`${styles.button} ${styles[`button${tone}`]}`}
                data-sound={CONFIRM_SOUND[variant]}
                onClick={onConfirm}
              >
                {confirmText}
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
