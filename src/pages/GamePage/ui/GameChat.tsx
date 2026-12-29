import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import type { LiveFeel } from '@/pages/GamePage/useLiveFeel'
import gameStyles from '@/pages/GamePage/Game.module.scss'

/** Le chat de la partie, jusqu'à l'écran de fin : une colonne s'il y a la place, sinon un tiroir */
export default function GameChat({
  live,
  nameOf,
  selfId,
  docked,
  writable,
  news,
  onClose,
}: {
  live: LiveFeel
  nameOf: (playerId: string) => string
  selfId: string
  docked: boolean
  /** Fermé pendant qu'on devine */
  writable: boolean
  news: string | null
  onClose: () => void
}) {
  return (
    <div
      className={docked ? gameStyles.chatDock : gameStyles.chatDrawer}
      id="game-chat"
      onKeyDown={(event) => event.key === 'Escape' && !docked && onClose()}
    >
      <ChatPanel
        drawer={!docked}
        messages={live.messages}
        nameOf={nameOf}
        selfId={selfId}
        onSend={live.send}
        open={writable}
        coolingDown={live.coolingDown}
        news={news}
        onClose={onClose}
      />
    </div>
  )
}
