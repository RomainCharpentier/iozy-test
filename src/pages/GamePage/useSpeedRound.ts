/**
 * Règle « rapidité » côté client (A-01) : les règles de la partie, les essais du joueur
 * local, « qui a trouvé » et les points de la manche. Ses propres écouteurs socket,
 * à part de Game.tsx (F-05 : la manche décrite à un endroit).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { getSocket } from '@/utils/socket'
import { soundManager } from '@/utils/sounds'
import { CLASSIC_RULES, MAX_ATTEMPTS, readRules, type GameRules } from '@/lib/game/rules'

export interface TargetState {
  attemptsLeft: number
  found: boolean
  /** Instant de la bonne réponse depuis le départ du chrono */
  atMs?: number
  points?: number
  first?: boolean
  /** Essais en tout sur la cible (réglage du salon) */
  max?: number
}

export interface GuessState {
  questionIndex: number
  main: TargetState
  fields: Record<string, TargetState>
}

/** Dernier essai jugé, pour le retour visuel (secousse, « trouvé ») */
export interface LastGuess {
  questionIndex: number
  field: string | null
  correct: boolean
  /** Compteur : un même résultat deux fois de suite rejoue l'animation */
  seq: number
}

const FRESH_TARGET: TargetState = { attemptsLeft: MAX_ATTEMPTS, found: false }

interface GuessResultPayload extends Partial<TargetState> {
  questionIndex: number
  field: string | null
  ok: boolean
  correct?: boolean
  reason?: string
}

export function useSpeedRound({
  roomCode,
  enabled,
  questionIndex,
}: {
  roomCode: string | null
  enabled: boolean
  questionIndex: number
}) {
  const [rules, setRules] = useState<GameRules>(CLASSIC_RULES)
  const [guess, setGuess] = useState<GuessState | null>(null)
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [lastGuess, setLastGuess] = useState<LastGuess | null>(null)
  const [found, setFound] = useState<{ questionIndex: number; ids: string[] }>({
    questionIndex: -1,
    ids: [],
  })
  const [roundPoints, setRoundPoints] = useState<{
    questionIndex: number
    points: Record<string, number>
    foundAt: Record<string, number>
  } | null>(null)
  const seqRef = useRef(0)

  useEffect(() => {
    if (!enabled) return
    const socket = getSocket()
    if (!socket) return

    const readSettingsRules = (data: { settings?: { rules?: unknown } } | undefined) => {
      if (data?.settings?.rules) setRules(readRules(data.settings.rules))
    }
    const handleRoomState = (state?: {
      settings?: { rules?: unknown }
      game?: { questionIndex?: number; foundPlayers?: string[] } | null
    }) => {
      readSettingsRules(state)
      if (!state) return
      const g = state.game
      if (g && typeof g.questionIndex === 'number' && Array.isArray(g.foundPlayers)) {
        setFound({ questionIndex: g.questionIndex, ids: g.foundPlayers })
      }
    }
    const handleRejoined = (data?: { room?: { settings?: { rules?: unknown } } }) =>
      readSettingsRules(data?.room)
    const handleStart = (data?: { rules?: unknown }) => {
      if (data?.rules) setRules(readRules(data.rules))
    }
    const handleResult = (result: GuessResultPayload) => {
      const key = result.field ?? 'main'
      setPending((prev) => ({ ...prev, [key]: false }))
      if (typeof result.attemptsLeft !== 'number') return // essai hors manche : rien à montrer
      const target: TargetState = {
        attemptsLeft: result.attemptsLeft,
        found: !!result.found,
        atMs: result.atMs,
        points: result.points,
        first: result.first,
      }
      setGuess((prev) => {
        const base =
          prev?.questionIndex === result.questionIndex
            ? prev
            : { questionIndex: result.questionIndex, main: FRESH_TARGET, fields: {} }
        return result.field
          ? { ...base, fields: { ...base.fields, [result.field]: target } }
          : { ...base, main: target }
      })
      if (result.ok) {
        seqRef.current += 1
        setLastGuess({
          questionIndex: result.questionIndex,
          field: result.field,
          correct: !!result.correct,
          seq: seqRef.current,
        })
        if (result.correct) soundManager.playSuccess()
        else soundManager.playError()
      }
    }
    const handleGuessState = (state: GuessState) => setGuess(state)
    const handleFound = ({
      playerId,
      field,
      questionIndex: index,
    }: {
      playerId: string
      field: string | null
      questionIndex: number
    }) => {
      if (field) return // « a trouvé » ne parle que du titre
      setFound((prev) =>
        prev.questionIndex === index
          ? { questionIndex: index, ids: [...new Set([...prev.ids, playerId])] }
          : { questionIndex: index, ids: [playerId] }
      )
    }
    const handleValidated = (data: {
      questionIndex?: number
      roundPoints?: Record<string, number>
      foundAt?: Record<string, number>
    }) => {
      if (data.roundPoints && typeof data.questionIndex === 'number') {
        setRoundPoints({
          questionIndex: data.questionIndex,
          points: data.roundPoints,
          foundAt: data.foundAt ?? {},
        })
      }
    }

    socket.on('room:state', handleRoomState)
    socket.on('room:rejoined', handleRejoined)
    socket.on('game:start', handleStart)
    socket.on('game:guess-result', handleResult)
    socket.on('game:guess-state', handleGuessState)
    socket.on('game:player-found', handleFound)
    socket.on('game:answers-validated', handleValidated)
    return () => {
      socket.off('room:state', handleRoomState)
      socket.off('room:rejoined', handleRejoined)
      socket.off('game:start', handleStart)
      socket.off('game:guess-result', handleResult)
      socket.off('game:guess-state', handleGuessState)
      socket.off('game:player-found', handleFound)
      socket.off('game:answers-validated', handleValidated)
    }
  }, [enabled])

  // Nouvelle question : rien d'envoyé, rien d'attendu
  useEffect(() => {
    setPending({})
  }, [questionIndex])

  /** Envoie un essai (`field` absent : le titre) ; refusé d'avance s'il n'y a plus d'essai */
  const submitGuess = useCallback(
    (text: string, field?: string) => {
      const trimmed = text.trim()
      if (!trimmed || !roomCode) return false
      const key = field ?? 'main'
      if (pending[key]) return false
      const current = guess?.questionIndex === questionIndex ? guess : null
      const target = field ? current?.fields[field] : current?.main
      if (target && (target.found || target.attemptsLeft <= 0)) return false
      const socket = getSocket()
      if (!socket) return false
      setPending((prev) => ({ ...prev, [key]: true }))
      socket.emit('game:guess', { roomCode, text: trimmed, ...(field ? { field } : {}) })
      return true
    },
    [roomCode, pending, guess, questionIndex]
  )

  const current = guess?.questionIndex === questionIndex ? guess : null
  // Le nombre d'essais est réglé dans le salon (1, 3 ou 5)
  const max = rules.attempts
  const fresh: TargetState = { attemptsLeft: max, found: false, max }
  const withMax = (t: TargetState | undefined) => (t ? { ...t, max } : fresh)
  return {
    rules,
    isSpeed: enabled && rules.mode === 'speed',
    mainTarget: withMax(current?.main),
    fieldTarget: (key: string) => withMax(current?.fields[key]),
    pending,
    lastGuess: lastGuess?.questionIndex === questionIndex ? lastGuess : null,
    foundPlayerIds: found.questionIndex === questionIndex ? found.ids : [],
    roundPoints: roundPoints?.questionIndex === questionIndex ? roundPoints : null,
    submitGuess,
  }
}

export type SpeedRound = ReturnType<typeof useSpeedRound>
