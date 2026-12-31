import { useState } from 'react'
import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import ChatButton from '@/components/layout/ChatButton'
import { useChatOpen } from '@/hooks/useChatOpen'
import { useLiveFeel } from '@/pages/GamePage/useLiveFeel'
import { useChatSound } from '@/hooks/useRoomSounds'
import { getPlayerId } from '@/utils/playerId'
import type { Player } from '@/lib/game/types'
import styles from '@/components/common/LobbyChat.module.scss'

/**
 * Le chat dès le salon, le même fil qu'en partie : une colonne ouverte quand l'écran a la place,
 * sinon un tiroir. Replié, il ne reste que `button` au bout de la barre du bas, et `strip` au
 * téléphone, sous la scène.
 */
export function useLobbyChat(roomCode: string | null, players: Player[]) {
  const selfId = getPlayerId()
  const nameOf = (id: string) =>
    id === selfId ? 'Toi' : (players.find((p) => p.id === id)?.name ?? 'Quelqu’un')
  const live = useLiveFeel({ roomCode, nameOf })
  useChatSound(live.messages)
  const last = live.messages.at(-1)
  const { docked, open, setOpen } = useChatOpen()
  const [seen, setSeen] = useState(last?.seq ?? 0)
  const toggle = (next: boolean) => {
    setSeen(last?.seq ?? 0)
    setOpen(next)
  }
  // Seul, personne à qui écrire ; la colonne, elle, garde sa place : rien ne bouge à l'arrivée
  if (!docked && players.length < 2 && live.messages.length === 0) {
    return { button: null, strip: null, panel: null }
  }

  const button = {
    open,
    unread: open ? 0 : live.messages.filter((m) => m.seq > seen && m.playerId !== selfId).length,
    onToggle: () => toggle(!open),
    controls: 'lobby-chat',
    last: last && { author: nameOf(last.playerId), text: last.text },
  }
  const folded = !(docked && open)

  return {
    button: folded && <ChatButton {...button} />,
    strip: folded && <ChatButton {...button} strip />,
    panel: open && (
      <div className={docked ? styles.dock : undefined}>
        <div
          id="lobby-chat"
          className={docked ? styles.docked : styles.drawer}
          onKeyDown={(event) => !docked && event.key === 'Escape' && toggle(false)}
        >
          <ChatPanel
            messages={live.messages}
            nameOf={nameOf}
            selfId={selfId}
            onSend={live.send}
            open
            drawer={!docked}
            coolingDown={live.coolingDown}
            onClose={() => toggle(false)}
          />
        </div>
      </div>
    ),
  }
}
