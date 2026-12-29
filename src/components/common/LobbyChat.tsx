import { useState } from 'react'
import { createPortal } from 'react-dom'
import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import ChatButton from '@/components/layout/ChatButton'
import { useChatOpen } from '@/hooks/useChatOpen'
import { useLiveFeel } from '@/pages/GamePage/useLiveFeel'
import { getPlayerId } from '@/utils/playerId'
import type { Player } from '@/lib/game/types'
import styles from '@/components/common/LobbyChat.module.scss'

/**
 * Le chat dès le salon, le même fil qu'en partie : une colonne dans `dock` quand l'écran a la
 * place, sinon un tiroir derrière son bouton de la barre du salon.
 */
export default function LobbyChat({
  roomCode,
  players,
  dock,
}: {
  roomCode: string
  players: Player[]
  /** La colonne de la page (`.dock`) ; hors de la capsule, dont le flou sert de repère */
  dock: HTMLElement | null
}) {
  const selfId = getPlayerId()
  const nameOf = (id: string) =>
    id === selfId ? 'Toi' : (players.find((p) => p.id === id)?.name ?? 'Quelqu’un')
  const live = useLiveFeel({ roomCode, nameOf })
  const last = live.messages.at(-1)?.seq ?? 0
  const { docked, open, setOpen } = useChatOpen()
  const [seen, setSeen] = useState(last)
  const toggle = (next: boolean) => {
    setSeen(last)
    setOpen(next)
  }
  // Seul, personne à qui écrire ; la colonne, elle, garde sa place : rien ne bouge à l'arrivée
  if (!docked && players.length < 2 && live.messages.length === 0) return null

  const panel = (
    <ChatPanel
      messages={live.messages}
      nameOf={nameOf}
      selfId={selfId}
      onSend={live.send}
      open
      drawer={!docked}
      coolingDown={live.coolingDown}
    />
  )

  return (
    <>
      <ChatButton
        open={open}
        unread={
          open ? 0 : live.messages.filter((m) => m.seq > seen && m.playerId !== selfId).length
        }
        onToggle={() => toggle(!open)}
        controls="lobby-chat"
      />
      {open &&
        docked &&
        dock &&
        createPortal(
          <div id="lobby-chat" className={styles.docked}>
            {panel}
          </div>,
          dock
        )}
      {open && !docked && (
        <div
          id="lobby-chat"
          className={styles.drawer}
          onKeyDown={(event) => event.key === 'Escape' && toggle(false)}
        >
          {panel}
        </div>
      )}
    </>
  )
}
