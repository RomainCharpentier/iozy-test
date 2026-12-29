import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { LogOut, type LucideIcon } from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { soundManager } from '@/utils/sounds'
import styles from '@/components/layout/RoomBar.module.scss'

/** Un bouton de la capsule : son symbole, et son nom quand `text` est donné (pas sur téléphone) */
export function RoomBarButton({
  icon: Icon,
  text,
  label,
  tone,
  children,
  ...button
}: {
  icon: LucideIcon
  text?: string
  /** Le nom complet, lu et en infobulle */
  label: string
  tone?: 'danger'
  children?: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={styles.button}
      data-tone={tone}
      aria-label={label}
      title={label}
      {...button}
    >
      <Icon size={18} aria-hidden="true" />
      {text && <span className={styles.text}>{text}</span>}
      {children}
    </button>
  )
}

/**
 * Les commandes du salon et de la partie (inviter, pause, sortie), dans le coin de la scène.
 * L'en-tête, lui, est au site et au profil (2026-12-29).
 */
export default function RoomBar({
  children,
  actions,
  quitLabel = 'Quitter le salon',
  confirm,
  onQuit,
}: {
  /** Le nom du salon, pour les lecteurs d'écran */
  children: ReactNode
  /** À droite, avant « Quitter » */
  actions?: ReactNode
  quitLabel?: string
  /** Une phrase à confirmer avant de sortir ; sans elle, la sortie est immédiate */
  confirm?: string
  onQuit: () => void
}) {
  const [asking, setAsking] = useState(false)
  return (
    <div className={styles.bar} role="region" aria-label="Ton salon" data-testid="room-bar">
      <div className="iozy-sr-only">{children}</div>
      {/* Posée sur la scène, toujours sombre */}
      <div className={styles.actions} data-theme="dark">
        {actions}
        <RoomBarButton
          icon={LogOut}
          text="Quitter"
          label={quitLabel}
          tone="danger"
          data-testid="quit-button"
          onClick={() => {
            soundManager.playClick()
            if (confirm) setAsking(true)
            else onQuit()
          }}
        />
      </div>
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
