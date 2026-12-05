/**
 * Fin de partie en ligne (phase 3) : le récapitulatif (A-04), le classement de la soirée
 * (N-07) et la progression du compte. Ses propres écouteurs socket, comme useSpeedRound.
 */
import { useEffect, useState } from 'react'
import { getSocket } from '@/utils/socket'
import type { Evening, GameRecap } from '@/lib/game/recap'
import type { ProgressGain } from '@/services/accountService'

interface EndPayload {
  recap?: GameRecap | null
  evening?: Evening | null
  phase?: string
}

export function useEndOfGame({ enabled }: { enabled: boolean }) {
  const [recap, setRecap] = useState<GameRecap | null>(null)
  const [evening, setEvening] = useState<Evening | null>(null)
  // Ce que la partie a rapporté au compte du joueur (rien sans compte)
  const [gain, setGain] = useState<ProgressGain | null>(null)

  useEffect(() => {
    if (!enabled) return
    const socket = getSocket()
    if (!socket) return

    const handleEnd = (data?: EndPayload) => {
      if (data?.recap) setRecap(data.recap)
      if (data?.evening) setEvening(data.evening)
    }
    const handleRoomState = (state?: EndPayload) => {
      if (!state) return
      if (state.evening) setEvening(state.evening)
      if (state.phase === 'finished' && state.recap) setRecap(state.recap)
    }
    // Nouvelle partie : l'ancien récapitulatif n'a plus cours
    const handleStart = () => {
      setRecap(null)
      setGain(null)
    }
    const handleProgress = (data?: ProgressGain) => {
      if (data && typeof data.xp === 'number') setGain(data)
    }

    socket.on('game:end', handleEnd)
    socket.on('room:state', handleRoomState)
    socket.on('game:start', handleStart)
    socket.on('account:progress', handleProgress)
    return () => {
      socket.off('account:progress', handleProgress)
      socket.off('game:end', handleEnd)
      socket.off('room:state', handleRoomState)
      socket.off('game:start', handleStart)
    }
  }, [enabled])

  return { recap, evening, gain }
}

export type EndOfGame = ReturnType<typeof useEndOfGame>
