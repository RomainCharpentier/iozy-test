import { useEffect, useRef } from 'react'
import type { ChatMessage } from '@/lib/game/chatLog'
import type { Player } from '@/lib/game/types'
import { settingsService } from '@/services/settingsService'
import { getPlayerId } from '@/utils/playerId'
import { soundManager } from '@/utils/sounds'

/** Un message d'un autre joueur s'entend ; ce qui s'est dit avant d'arriver, non */
export function useChatSound(messages: ChatMessage[]) {
  const last = messages.at(-1)
  const heard = useRef(last?.seq)
  useEffect(() => {
    if (!last || last.seq === heard.current) return
    heard.current = last.seq
    if (last.playerId !== getPlayerId() && settingsService.getSetting('chatSound')) {
      soundManager.play('chat')
    }
  }, [last])
}

/** Au salon : qui entre, qui sort, qui danse (sa propre danse sonne au clic) */
export function useLobbySounds(players: Player[], dances: Record<string, number>) {
  const known = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (players.length === 0) return
    const before = known.current
    const now = new Set(players.map((p) => p.id))
    known.current = now
    if (!before) return
    if ([...now].some((id) => !before.has(id))) soundManager.play('join')
    else if ([...before].some((id) => !now.has(id))) soundManager.play('part')
  }, [players])

  const self = getPlayerId()
  const danced = Object.entries(dances).reduce((sum, [id, n]) => (id === self ? sum : sum + n), 0)
  useEffect(() => {
    if (danced > 0) soundManager.play('dance')
  }, [danced])
}
