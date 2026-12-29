import { Pause } from 'lucide-react'
import ChatButton from '@/components/layout/ChatButton'
import RoomBar, { RoomBarButton, RoomCount } from '@/components/layout/RoomBar'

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

/** La barre du salon pendant la partie : inviter, le chat, la pause, sortir */
export default function GameTopBar({
  roomCode,
  playerCount,
  inviteLink,
  onQuit,
  onPause,
  chat,
}: GameTopBarProps) {
  return (
    <RoomBar
      quitLabel="Quitter la partie"
      onQuit={onQuit}
      actions={
        <>
          {chat && <ChatButton {...chat} controls="game-chat" />}
          {onPause && (
            <RoomBarButton
              icon={Pause}
              text="Pause"
              label="Mettre la partie en pause pour tout le monde"
              onClick={onPause}
              data-testid="pause-button"
            />
          )}
        </>
      }
    >
      <RoomCount code={roomCode} count={playerCount} inviteLink={inviteLink} />
    </RoomBar>
  )
}
