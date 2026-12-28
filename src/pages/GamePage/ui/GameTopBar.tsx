import { MessageCircle, Pause } from 'lucide-react'
import { HeaderSlot } from '@/components/layout/HeaderSlots'
import RoomChip from '@/components/layout/RoomChip'
import headerStyles from '@/components/layout/Header.module.scss'

interface GameTopBarProps {
  roomCode: string
  /** Joueurs connectés */
  playerCount: number
  /** Absent en solo */
  inviteLink?: string | null
  onQuit: () => void // Ouvre la confirmation de sortie (voir QuitGameDialog)
  /** Hôte seulement : met la partie en pause pour tous (F-05) */
  onPause?: () => void
  /** Le chat : absent quand on joue seul */
  chat?: { open: boolean; unread: number; onToggle: () => void }
}

/** Ce que la partie pose dans l'en-tête : la pastille du salon, le chat et la pause */
export default function GameTopBar({
  roomCode,
  playerCount,
  inviteLink,
  onQuit,
  onPause,
  chat,
}: GameTopBarProps) {
  return (
    <>
      <HeaderSlot name="room">
        <RoomChip
          code={roomCode}
          count={playerCount}
          inviteLink={inviteLink}
          quitLabel="Quitter la partie"
          onQuit={onQuit}
        />
      </HeaderSlot>
      <HeaderSlot name="tools">
        {chat && <ChatButton {...chat} controls="game-chat" />}
        {onPause && (
          <button
            type="button"
            className={`${headerStyles.iconBtn} ${headerStyles.wide}`}
            aria-label="Mettre la partie en pause pour tout le monde"
            title="Mettre la partie en pause pour tout le monde"
            onClick={onPause}
            data-testid="pause-button"
          >
            <Pause size={20} aria-hidden="true" />
          </button>
        )}
      </HeaderSlot>
      {onPause && (
        <HeaderSlot name="menu">
          <button type="button" className={headerStyles.menuItem} onClick={onPause}>
            <Pause size={18} aria-hidden="true" />
            Mettre en pause
          </button>
        </HeaderSlot>
      )}
    </>
  )
}

/** Le chat, dans l'en-tête : ouvre le tiroir et compte les messages arrivés fermé */
export function ChatButton({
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
  const label = unread > 0 ? `Chat, ${unread} non lu${unread > 1 ? 's' : ''}` : 'Chat'
  return (
    <button
      type="button"
      className={headerStyles.iconBtn}
      aria-label={label}
      title={label}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
      data-testid="chat-button"
    >
      <MessageCircle size={20} aria-hidden="true" />
      {unread > 0 && (
        <span className={headerStyles.unread} aria-hidden="true">
          {Math.min(unread, 99)}
        </span>
      )}
    </button>
  )
}
