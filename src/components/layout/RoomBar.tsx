import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { LogOut, UserPlus, Users, type LucideIcon } from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { copyInviteLink } from '@/lib/game/invite'
import { soundManager } from '@/utils/sounds'
import styles from '@/components/layout/RoomBar.module.scss'

/** Un bouton de la barre : son symbole et son nom (le symbole seul sur téléphone) */
export function RoomBarButton({
  icon: Icon,
  text,
  label = text,
  tone,
  children,
  ...button
}: {
  icon: LucideIcon
  text: string
  /** Le nom complet, quand le texte affiché l'abrège */
  label?: string
  tone?: 'danger' | 'main'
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
      <span className={styles.text}>{text}</span>
      {children}
    </button>
  )
}

/**
 * La barre du salon, sous l'en-tête et toujours au même endroit : au salon, en partie, et sur
 * les autres pages tant qu'il est ouvert. L'en-tête, lui, est au site et au profil (2026-12-29).
 */
export default function RoomBar({
  children,
  actions,
  quitLabel = 'Quitter le salon',
  confirm,
  onQuit,
}: {
  /** À gauche : de quel salon il s'agit */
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
      <div className={styles.who}>{children}</div>
      <div className={styles.actions}>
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

/** En partie : combien on est, et le code (le toucher copie le lien) */
export function RoomCount({
  code,
  count,
  inviteLink,
}: {
  code: string
  count: number
  /** Absent en solo : personne ne peut entrer */
  inviteLink?: string | null
}) {
  return (
    <>
      <span className={styles.count} title={`${count} joueur${count > 1 ? 's' : ''}`}>
        <Users size={18} aria-hidden="true" />
        {count}
        <span className="iozy-sr-only"> joueur{count > 1 ? 's' : ''}</span>
      </span>
      {inviteLink && (
        <button
          type="button"
          className={styles.button}
          aria-label="Copier le lien du salon pour inviter des joueurs"
          title="Copier le lien du salon pour inviter des joueurs"
          data-testid="invite-button"
          onClick={() => void copyInviteLink(inviteLink)}
        >
          <UserPlus size={18} aria-hidden="true" />
          <span className={styles.code}>{code}</span>
        </button>
      )}
    </>
  )
}
