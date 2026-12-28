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
  // Dernier texte envoyé par cible (titre : 'main'), pour ne pas le reproposer à la fin du chrono
  const sentRef = useRef<{ questionIndex: number; texts: Record<string, string> }>({
    questionIndex: -1,
    texts: {},
  })
  // Essai refusé parce que l'extrait n'a pas commencé (avant le « go ») : on le dit
  const [early, setEarly] = useState<{ questionIndex: number; key: string } | null>(null)
  // Fin de la devinette selon le serveur, en heure locale (null : pas partie, en pause, finie).
  // Le chrono affiché suit le média et finit souvent après : on ne peut pas s'y fier.
  const [deadline, setDeadline] = useState<{ questionIndex: number; at: number } | null>(null)
  const questionIndexRef = useRef(questionIndex)
  questionIndexRef.current = questionIndex

  useEffect(() => {
    if (!enabled) return
    const socket = getSocket()
    if (!socket) return

    const readSettingsRules = (data: { settings?: { rules?: unknown } } | undefined) => {
      if (data?.settings?.rules) setRules(readRules(data.settings.rules))
    }
    const keepRoundPoints = (data: {
      questionIndex?: number
      roundPoints?: Record<string, number>
      foundAt?: Record<string, number>
    }) => {
      if (!data.roundPoints || typeof data.questionIndex !== 'number') return
      setRoundPoints({
        questionIndex: data.questionIndex,
        points: data.roundPoints,
        foundAt: data.foundAt ?? {},
      })
    }
    const handleRoomState = (state?: {
      settings?: { rules?: unknown }
      game?: {
        questionIndex?: number
        foundPlayers?: string[]
        roundPoints?: Record<string, number>
        foundAt?: Record<string, number>
      } | null
    }) => {
      readSettingsRules(state)
      if (!state) return
      const g = state.game
      if (g && typeof g.questionIndex === 'number' && Array.isArray(g.foundPlayers)) {
        setFound({ questionIndex: g.questionIndex, ids: g.foundPlayers })
      }
      if (g) keepRoundPoints(g)
    }
    const handleRejoined = (data?: { room?: { settings?: { rules?: unknown } } }) =>
      readSettingsRules(data?.room)
    const handleStart = (data?: { rules?: unknown }) => {
      if (data?.rules) setRules(readRules(data.rules))
      // Nouvelle partie : l'extrait de même rang repart de zéro. Simple retour en jeu :
      // game:guess-state et room:state, qui suivent, rendent les essais et les points.
      setGuess(null)
      setLastGuess(null)
      setRoundPoints(null)
    }
    const handleResult = (result: GuessResultPayload) => {
      const key = result.field ?? 'main'
      setPending((prev) => ({ ...prev, [key]: false }))
      if (result.reason === 'NOT_STARTED') {
        setEarly({ questionIndex: result.questionIndex, key })
        // Pas compté : il pourra être reproposé
        if (sentRef.current.questionIndex === result.questionIndex)
          delete sentRef.current.texts[key]
      }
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
    const handleGo = (data?: { startedAt?: number; durationMs?: number; serverTime?: number }) => {
      const { startedAt, durationMs, serverTime } = data ?? {}
      if (typeof startedAt !== 'number' || typeof durationMs !== 'number') return
      if (typeof serverTime !== 'number') return
      setDeadline({
        questionIndex: questionIndexRef.current,
        at: Date.now() + startedAt + durationMs - serverTime,
      })
    }
    const handleSync = (data?: {
      timeRemainingMs?: number
      phase?: string
      questionIndex?: number
    }) => {
      if (!data || data.phase === 'reveal' || typeof data.timeRemainingMs !== 'number') return
      setDeadline({
        questionIndex: data.questionIndex ?? questionIndexRef.current,
        at: Date.now() + data.timeRemainingMs,
      })
    }
    // En pause, plus d'échéance ; à la reprise, game:sync en redonne une
    const handlePaused = () => setDeadline(null)
    // Reçu au retour en jeu : un essai encore attendu s'est perdu dans la coupure
    const handleGuessState = (state: GuessState) => {
      setGuess(state)
      setPending((prev) => {
        for (const key of Object.keys(prev)) if (prev[key]) delete sentRef.current.texts[key]
        return {}
      })
    }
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
    const handleValidated = (data: Parameters<typeof keepRoundPoints>[0]) => {
      setDeadline(null)
      keepRoundPoints(data)
    }

    socket.on('room:state', handleRoomState)
    socket.on('room:rejoined', handleRejoined)
    socket.on('game:start', handleStart)
    socket.on('game:guess-result', handleResult)
    socket.on('game:guess-state', handleGuessState)
    socket.on('game:player-found', handleFound)
    socket.on('game:answers-validated', handleValidated)
    socket.on('game:go', handleGo)
    socket.on('game:sync', handleSync)
    socket.on('game:paused', handlePaused)
    return () => {
      socket.off('game:go', handleGo)
      socket.off('game:sync', handleSync)
      socket.off('game:paused', handlePaused)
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
      setEarly(null)
      if (sentRef.current.questionIndex !== questionIndex) {
        sentRef.current = { questionIndex, texts: {} }
      }
      sentRef.current.texts[key] = trimmed
      socket.emit('game:guess', { roomCode, text: trimmed, ...(field ? { field } : {}) })
      return true
    },
    [roomCode, pending, guess, questionIndex]
  )

  const current = guess?.questionIndex === questionIndex ? guess : null
  // Le nombre d'essais est réglé dans le salon (1, 3 ou 5) ; un seul avec « Quatre choix »
  const max = rules.choices ? 1 : rules.attempts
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
    /** Fin de la devinette selon le serveur (heure locale, ms), null hors devinette */
    deadline: deadline?.questionIndex === questionIndex ? deadline.at : null,
    /** L'essai de cette cible a été refusé : l'extrait n'avait pas commencé */
    tooEarly: (key = 'main') => early?.questionIndex === questionIndex && early.key === key,
    /** Dernier texte envoyé pour cette cible, sur la question en cours */
    lastSent: (key = 'main') =>
      sentRef.current.questionIndex === questionIndex ? sentRef.current.texts[key] : undefined,
  }
}

export type SpeedRound = ReturnType<typeof useSpeedRound>
