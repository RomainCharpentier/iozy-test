import { MessageCircle } from 'lucide-react'
import { RoomBarButton } from '@/components/layout/RoomBar'
import styles from '@/components/layout/RoomBar.module.scss'

/** Le chat, dans la barre du salon : ouvre le tiroir et compte les messages arrivés fermé */
export default function ChatButton({
  open,
  unread,
  onToggle,
  controls,
}: {
  open: boolean
  unread: number
  onToggle: () => void
  /** L'identifiant du tiroir */
  controls: string
}) {
  return (
    <RoomBarButton
      icon={MessageCircle}
      text="Chat"
      label={unread > 0 ? `Chat, ${unread} non lu${unread > 1 ? 's' : ''}` : 'Chat'}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
      data-testid="chat-button"
    >
      {unread > 0 && (
        <span className={styles.unread} aria-hidden="true">
          {Math.min(unread, 99)}
        </span>
      )}
    </RoomBarButton>
  )
}
