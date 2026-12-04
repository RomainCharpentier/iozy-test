/**
 * Ce qui pilote la soirée autour de la manche (phase 6) : l'écran de salon relié
 * (N-03 : les téléphones deviennent des manettes), la pause (F-05) et l'animateur
 * (DR-10 : l'hôte qui ne joue pas voit la réponse). Ses propres écouteurs socket,
 * à part de Game.tsx, comme useSpeedRound.
 */
import { useCallback, useEffect, useState } from 'react'
import { getSocket } from '@/utils/socket'

export type PauseReason = 'host' | 'screen-lost'

export interface RoomPause {
  reason: PauseReason
  since?: number
}

export interface AnimatorAnswer {
  questionIndex: number
  answer: string
  aliases?: string[]
  fields?: Record<string, string>
  guess?: string[]
}

interface PublicPlayer {
  id: string
  isHost?: boolean
  isAnimator?: boolean
}

interface RoomStatePayload {
  players?: PublicPlayer[]
  screen?: { connected: boolean } | null
  pause?: RoomPause | null
  settings?: { hostPlays?: boolean }
}

export function useRoomControl({
  roomCode,
  playerId,
}: {
  roomCode: string | null
  playerId: string | null
}) {
  const [screen, setScreen] = useState<{ connected: boolean } | null>(null)
  const [pause, setPause] = useState<RoomPause | null>(null)
  const [isAnimator, setIsAnimator] = useState(false)
  const [animatorAnswer, setAnimatorAnswer] = useState<AnimatorAnswer | null>(null)

  useEffect(() => {
    const socket = getSocket()
    if (!socket || !roomCode) return

    const handleRoomState = (state: RoomStatePayload) => {
      if (state.screen !== undefined) setScreen(state.screen ?? null)
      if (state.pause !== undefined) setPause(state.pause ?? null)
      const me = state.players?.find((p) => p.id === playerId)
      if (me) {
        setIsAnimator(
          me.isAnimator === true || (me.isHost === true && state.settings?.hostPlays === false)
        )
      }
    }
    const handlePaused = ({ reason }: { reason: PauseReason }) =>
      setPause({ reason, since: Date.now() })
    const handleResumed = () => setPause(null)
    const handleAnimatorAnswer = (payload: AnimatorAnswer) => setAnimatorAnswer(payload)

    socket.on('room:state', handleRoomState)
    socket.on('game:paused', handlePaused)
    socket.on('game:resumed', handleResumed)
    socket.on('game:animator-answer', handleAnimatorAnswer)
    return () => {
      socket.off('room:state', handleRoomState)
      socket.off('game:paused', handlePaused)
      socket.off('game:resumed', handleResumed)
      socket.off('game:animator-answer', handleAnimatorAnswer)
    }
  }, [roomCode, playerId])

  const emit = useCallback(
    (event: string) => {
      if (roomCode) getSocket()?.emit(event, { roomCode })
    },
    [roomCode]
  )

  return {
    /** Un écran relié et connecté : le son est sur la télé */
    screenConnected: screen?.connected === true,
    hasScreen: screen !== null,
    pause,
    isAnimator,
    animatorAnswer,
    pauseGame: () => emit('game:pause'),
    resumeGame: () => emit('game:resume'),
    /** Écran perdu : on continue sans lui (le son revient sur chaque appareil) */
    continueWithoutScreen: () => {
      emit('screen:unpair')
      emit('game:resume')
    },
    revealNow: () => emit('game:reveal-now'),
    nextQuestion: () => emit('game:next'),
  }
}

export type RoomControl = ReturnType<typeof useRoomControl>
