/**
 * Réactions en direct et annonces de séries : leurs propres écouteurs socket, à part
 * de Game.tsx (même principe que `useSpeedRound`). Sert au joueur et à l'écran du salon.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { getSocket } from '@/utils/socket'
import {
  REACTION_COOLDOWN_MS,
  REACTION_SHOW_MS,
  streakNews,
  type ReactionId,
  type StreakNewsInput,
} from '@/lib/game/liveFeel'

export interface LiveReaction {
  reaction: string
  /** Compteur : la même réaction deux fois de suite rejoue l'animation */
  seq: number
}

export interface StreakNews {
  questionIndex: number
  text: string
}

export function useLiveFeel({
  roomCode,
  nameOf,
}: {
  roomCode: string | null
  /** Nom affiché d'un joueur (« Toi » pour soi) */
  nameOf: (playerId: string) => string
}) {
  const [reactions, setReactions] = useState<Record<string, LiveReaction>>({})
  const [news, setNews] = useState<StreakNews | null>(null)
  const [coolingDown, setCoolingDown] = useState(false)
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const seqRef = useRef(0)
  const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Lu par un écouteur socket : toujours le dernier
  const nameOfRef = useRef(nameOf)
  nameOfRef.current = nameOf

  useEffect(() => {
    if (!roomCode) return
    const socket = getSocket()
    if (!socket) return
    const timers = timersRef.current

    const onReaction = ({ playerId, reaction }: { playerId: string; reaction: string }) => {
      if (typeof playerId !== 'string' || typeof reaction !== 'string') return
      seqRef.current += 1
      const seq = seqRef.current
      setReactions((prev) => ({ ...prev, [playerId]: { reaction, seq } }))
      const previous = timers.get(playerId)
      if (previous) clearTimeout(previous)
      timers.set(
        playerId,
        setTimeout(() => {
          timers.delete(playerId)
          setReactions((prev) => {
            if (prev[playerId]?.seq !== seq) return prev
            const { [playerId]: _gone, ...rest } = prev
            return rest
          })
        }, REACTION_SHOW_MS)
      )
    }

    const onValidated = (payload: StreakNewsInput & { questionIndex?: number }) => {
      const text = streakNews(payload, (id) => nameOfRef.current(id))
      setNews(text ? { questionIndex: payload.questionIndex ?? -1, text } : null)
    }

    const onNewQuestion = () => setNews(null)

    socket.on('game:reaction', onReaction)
    socket.on('game:answers-validated', onValidated)
    socket.on('game:next', onNewQuestion)
    socket.on('game:start', onNewQuestion)
    return () => {
      socket.off('game:reaction', onReaction)
      socket.off('game:answers-validated', onValidated)
      socket.off('game:next', onNewQuestion)
      socket.off('game:start', onNewQuestion)
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [roomCode])

  useEffect(
    () => () => {
      if (cooldownRef.current) clearTimeout(cooldownRef.current)
    },
    []
  )

  const react = useCallback(
    (reaction: ReactionId) => {
      if (!roomCode || cooldownRef.current) return
      const socket = getSocket()
      if (!socket) return
      socket.emit('game:react', { roomCode, reaction })
      setCoolingDown(true)
      cooldownRef.current = setTimeout(() => {
        cooldownRef.current = null
        setCoolingDown(false)
      }, REACTION_COOLDOWN_MS)
    },
    [roomCode]
  )

  return { reactions, news, react, coolingDown }
}

export type LiveFeel = ReturnType<typeof useLiveFeel>
