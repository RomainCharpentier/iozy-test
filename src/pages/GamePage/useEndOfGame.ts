/**
 * Fin de partie en ligne (phase 3) : le récapitulatif (A-04), le classement de la soirée
 * (N-07) et les contestations (A-02). Ses propres écouteurs socket, comme useSpeedRound.
 */
import { useCallback, useEffect, useState } from 'react'
import { getSocket } from '@/utils/socket'
import type { Contest, Evening, GameRecap } from '@/lib/game/recap'
import type { ProgressGain } from '@/services/accountService'

interface EndPayload {
  recap?: GameRecap | null
  evening?: Evening | null
  contests?: Contest[]
  phase?: string
}

export function useEndOfGame({ roomCode, enabled }: { roomCode: string | null; enabled: boolean }) {
  const [recap, setRecap] = useState<GameRecap | null>(null)
  const [evening, setEvening] = useState<Evening | null>(null)
  const [contests, setContests] = useState<Contest[]>([])
  // Ce que la partie a rapporté au compte du joueur (rien sans compte)
  const [gain, setGain] = useState<ProgressGain | null>(null)

  useEffect(() => {
    if (!enabled) return
    const socket = getSocket()
    if (!socket) return

    const handleEnd = (data?: EndPayload) => {
      if (data?.recap) setRecap(data.recap)
      if (data?.evening) setEvening(data.evening)
      setContests([])
    }
    const handleRoomState = (state?: EndPayload) => {
      if (!state) return
      if (state.evening) setEvening(state.evening)
      if (state.phase === 'finished') {
        if (state.recap) setRecap(state.recap)
        if (Array.isArray(state.contests)) setContests(state.contests)
      }
    }
    // Nouvelle partie : l'ancien récapitulatif n'a plus cours
    const handleStart = () => {
      setRecap(null)
      setContests([])
      setGain(null)
    }
    const handleProgress = (data?: ProgressGain) => {
      if (data && typeof data.xp === 'number') setGain(data)
    }
    const handleContests = (list?: Contest[]) => {
      if (Array.isArray(list)) setContests(list)
    }

    socket.on('game:end', handleEnd)
    socket.on('room:state', handleRoomState)
    socket.on('game:start', handleStart)
    socket.on('game:contests', handleContests)
    socket.on('account:progress', handleProgress)
    return () => {
      socket.off('account:progress', handleProgress)
      socket.off('game:end', handleEnd)
      socket.off('room:state', handleRoomState)
      socket.off('game:start', handleStart)
      socket.off('game:contests', handleContests)
    }
  }, [enabled])

  /** « J'avais mis “Furuba” » : le serveur reprend le texte qu'il a gardé */
  const contest = useCallback(
    (questionIndex: number) => {
      const socket = getSocket()
      if (!socket || !roomCode) return
      socket.emit('game:contest', { roomCode, questionIndex })
    },
    [roomCode]
  )

  /** L'hôte tranche */
  const resolve = useCallback(
    (contestId: string, accept: boolean) => {
      const socket = getSocket()
      if (!socket || !roomCode) return
      socket.emit('game:contest-resolve', { roomCode, contestId, accept })
    },
    [roomCode]
  )

  return { recap, evening, contests, gain, contest, resolve }
}

export type EndOfGame = ReturnType<typeof useEndOfGame>
