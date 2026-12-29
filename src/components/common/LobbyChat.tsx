import { useState } from 'react'
import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import ChatButton from '@/components/layout/ChatButton'
import { useLiveFeel } from '@/pages/GamePage/useLiveFeel'
import { getPlayerId } from '@/utils/playerId'
import type { Player } from '@/lib/game/types'
import styles from '@/components/common/LobbyChat.module.scss'

/** Le chat dès le salon, derrière son bouton de la barre du salon comme en partie : le même fil */
export default function LobbyChat({ roomCode, players }: { roomCode: string; players: Player[] }) {
  const selfId = getPlayerId()
  const nameOf = (id: string) =>
    id === selfId ? 'Toi' : (players.find((p) => p.id === id)?.name ?? 'Quelqu’un')
  const live = useLiveFeel({ roomCode, nameOf })
  const last = live.messages.at(-1)?.seq ?? 0
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(last)
  const toggle = (next: boolean) => {
    setSeen(last)
    setOpen(next)
  }
  // Seul, personne à qui écrire
  if (players.length < 2 && live.messages.length === 0) return null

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
      {open && (
        <div
          id="lobby-chat"
          className={styles.drawer}
          onKeyDown={(event) => event.key === 'Escape' && toggle(false)}
        >
          <ChatPanel
            messages={live.messages}
            nameOf={nameOf}
            selfId={selfId}
            onSend={live.send}
            open
            drawer
            coolingDown={live.coolingDown}
          />
        </div>
      )}
    </>
  )
}
