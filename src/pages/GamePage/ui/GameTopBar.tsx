import { Pause, UserPlus } from 'lucide-react'
import RoomBar, { RoomBarButton } from '@/components/layout/RoomBar'
import { copyInviteLink } from '@/lib/game/invite'

interface GameTopBarProps {
  roomCode: string
  /** Absent en solo */
  inviteLink?: string | null
  onQuit: () => void // Ouvre la confirmation de sortie (voir QuitGameDialog)
  /** Hôte seulement : met la partie en pause pour tous (F-05) */
  onPause?: () => void
}

/** Les commandes de la partie, sur la scène : inviter, la pause, sortir */
export default function GameTopBar({ roomCode, inviteLink, onQuit, onPause }: GameTopBarProps) {
  return (
    <RoomBar
      quitLabel="Quitter la partie"
      onQuit={onQuit}
      actions={
        <>
          {inviteLink && (
            <RoomBarButton
              icon={UserPlus}
              label="Copier le lien du salon pour inviter des joueurs"
              onClick={() => void copyInviteLink(inviteLink)}
              data-testid="invite-button"
            />
          )}
          {onPause && (
            <RoomBarButton
              icon={Pause}
              label="Mettre la partie en pause pour tout le monde"
              onClick={onPause}
              data-testid="pause-button"
            />
          )}
        </>
      }
    >
      {inviteLink ? `Salon ${roomCode}` : 'En solo'}
    </RoomBar>
  )
}
