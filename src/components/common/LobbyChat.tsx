import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import { useLiveFeel } from '@/pages/GamePage/useLiveFeel'
import { getPlayerId } from '@/utils/playerId'
import type { Player } from '@/lib/game/types'

/** Le chat dès le salon : le même fil que la partie, qui le reprend au lancement */
export default function LobbyChat({ roomCode, players }: { roomCode: string; players: Player[] }) {
  const selfId = getPlayerId()
  const nameOf = (id: string) =>
    id === selfId ? 'Toi' : (players.find((p) => p.id === id)?.name ?? 'Quelqu’un')
  const live = useLiveFeel({ roomCode, nameOf })
  return (
    <ChatPanel
      messages={live.messages}
      nameOf={nameOf}
      selfId={selfId}
      onSend={live.send}
      open
      coolingDown={live.coolingDown}
    />
  )
}
