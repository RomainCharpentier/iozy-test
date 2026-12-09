/**
 * Petit chat de partie et annonces de séries : leurs propres écouteurs socket, à part
 * de Game.tsx (même principe que `useSpeedRound`). Sert au joueur et à l'écran du salon.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { getSocket } from '@/utils/socket'
import {
  CHAT_BUBBLE_MS,
  CHAT_COOLDOWN_MS,
  CHAT_LOG_MAX,
  CHAT_MAX_LENGTH,
  streakNews,
  type StreakNewsInput,
} from '@/lib/game/liveFeel'

/** Le dernier message d'un joueur, en bulle au-dessus de son personnage */
export interface LiveBubble {
  text: string
  /** Compteur : le même message deux fois de suite rejoue l'animation */
  seq: number
}

export interface ChatMessage {
  seq: number
  playerId: string
  text: string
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
  const [bubbles, setBubbles] = useState<Record<string, LiveBubble>>({})
  const [messages, setMessages] = useState<ChatMessage[]>([])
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

    const onChat = ({ playerId, text }: { playerId: string; text: string }) => {
      if (typeof playerId !== 'string' || typeof text !== 'string' || !text) return
      seqRef.current += 1
      const seq = seqRef.current
      setMessages((prev) => [...prev, { seq, playerId, text }].slice(-CHAT_LOG_MAX))
      setBubbles((prev) => ({ ...prev, [playerId]: { text, seq } }))
      const previous = timers.get(playerId)
      if (previous) clearTimeout(previous)
      timers.set(
        playerId,
        setTimeout(() => {
          timers.delete(playerId)
          setBubbles((prev) => {
            if (prev[playerId]?.seq !== seq) return prev
            const { [playerId]: _gone, ...rest } = prev
            return rest
          })
        }, CHAT_BUBBLE_MS)
      )
    }

    const onValidated = (payload: StreakNewsInput & { questionIndex?: number }) => {
      const text = streakNews(payload, (id) => nameOfRef.current(id))
      setNews(text ? { questionIndex: payload.questionIndex ?? -1, text } : null)
    }

    const onNewQuestion = () => setNews(null)

    socket.on('game:chat', onChat)
    socket.on('game:answers-validated', onValidated)
    socket.on('game:next', onNewQuestion)
    socket.on('game:start', onNewQuestion)
    return () => {
      socket.off('game:chat', onChat)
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

  /** Envoie un message ; false s'il n'est pas parti (vide, trop tôt, pas de connexion) */
  const send = useCallback(
    (text: string): boolean => {
      const message = text.trim().slice(0, CHAT_MAX_LENGTH)
      if (!roomCode || !message || cooldownRef.current) return false
      const socket = getSocket()
      if (!socket) return false
      socket.emit('game:chat', { roomCode, text: message })
      setCoolingDown(true)
      cooldownRef.current = setTimeout(() => {
        cooldownRef.current = null
        setCoolingDown(false)
      }, CHAT_COOLDOWN_MS)
      return true
    },
    [roomCode]
  )

  return { bubbles, messages, news, send, coolingDown }
}

export type LiveFeel = ReturnType<typeof useLiveFeel>
