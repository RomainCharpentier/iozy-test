/**
 * L'écran du salon (N-03) : une télé ouvre `/ecran`, affiche un code à 4 chiffres,
 * l'hôte le saisit dans son salon. L'écran n'est pas un joueur : il suit la partie
 * (room:state, game:*), joue l'extrait et dit au serveur quand il l'a chargé.
 * Son jeton reste en mémoire : un rechargement de la page redemande un code.
 */
import type { PlayerLook } from '@/lib/game/types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { announceScreenCode } from '@/lib/game/castScreen'
import { connectSocket } from '@/utils/socket'
import type { Question } from '@/types'
import { CLASSIC_RULES, type GameRules } from '@/lib/game/rules'

export interface ScreenPlayer {
  id: string
  name: string
  avatar?: string
  score: number
  isHost?: boolean
  connected?: boolean
  isAnimator?: boolean
  /** Équipe (N-04), null sans équipes */
  team?: string | null
  /** Avatar composé du compte */
  look?: PlayerLook | null
}

export type ScreenStage = 'code' | 'lobby' | 'game' | 'end'

export interface ScreenRound {
  questionIndex: number
  total: number
  question: Question | null
  waitingForGo: boolean
  isReveal: boolean
  /** Échéance locale du chrono (guess ou reveal) */
  deadline: number | null
  /** Temps figé pendant une pause, en ms */
  frozenMs: number | null
  revealedAnswer: string | null
  acceptedAnswers: string[]
  /** Champs de l'extrait (chanson, artiste…), connus à la révélation seulement */
  correctFields: Record<string, string>
  foundIds: string[]
  /** Règle « classique » : qui a répondu (jamais quoi) */
  answeredIds: string[]
  /** Au reveal (`game:answers-validated`) : ce que chacun a tapé, juste ou faux, ses points */
  playerAnswers: Record<string, string>
  validatedAnswers: Record<string, boolean>
  roundPoints?: Record<string, number>
  foundAt?: Record<string, number>
}

const EMPTY_ROUND: ScreenRound = {
  questionIndex: 0,
  total: 0,
  question: null,
  waitingForGo: true,
  isReveal: false,
  deadline: null,
  frozenMs: null,
  revealedAnswer: null,
  acceptedAnswers: [],
  correctFields: {},
  foundIds: [],
  answeredIds: [],
  playerAnswers: {},
  validatedAnswers: {},
}

/** L'extrait en cours dans `room:state` ; la réponse n'y est qu'une fois révélée */
interface RoomGame {
  questionIndex: number
  /** « Le dernier choisit » : qui choisit le thème du prochain extrait */
  themePick?: { playerId: string }
  answeredPlayers?: string[]
  foundPlayers?: string[]
  correctAnswer?: string
  acceptedAnswers?: string[]
  correctFields?: Record<string, string>
  playerAnswers?: Record<string, string>
  validatedAnswers?: Record<string, boolean>
  roundPoints?: Record<string, number>
  foundAt?: Record<string, number>
}

/** Rend à la télé ce qu'une coupure lui a fait manquer sur l'extrait en cours */
function catchUp(round: ScreenRound, game: RoomGame): ScreenRound {
  if (game.questionIndex !== round.questionIndex) return round
  const seen = {
    ...round,
    answeredIds: game.answeredPlayers ?? round.answeredIds,
    foundIds: [...new Set([...round.foundIds, ...(game.foundPlayers ?? [])])],
  }
  if (game.correctAnswer === undefined) return seen
  const validated = game.validatedAnswers ?? {}
  const winners = Object.keys(validated).filter((id) => id !== '_validated' && validated[id])
  return {
    ...seen,
    foundIds: [...new Set([...seen.foundIds, ...winners])],
    revealedAnswer: game.correctAnswer,
    acceptedAnswers: game.acceptedAnswers ?? [],
    correctFields: game.correctFields ?? {},
    playerAnswers: game.playerAnswers ?? round.playerAnswers,
    validatedAnswers: validated,
    roundPoints: game.roundPoints ?? round.roundPoints,
    foundAt: game.foundAt ?? round.foundAt,
  }
}

/** Temps restant affiché (secondes entières, arrondi au-dessus) */
export function secondsLeft(round: Pick<ScreenRound, 'deadline' | 'frozenMs'>, now: number) {
  if (round.frozenMs !== null) return Math.ceil(round.frozenMs / 1000)
  if (round.deadline === null) return null
  return Math.max(0, Math.ceil((round.deadline - now) / 1000))
}

/** Les joueurs classés pour l'écran (l'animateur ne joue pas) */
export function rankPlayers(players: ScreenPlayer[]): ScreenPlayer[] {
  return players
    .filter((p) => !p.isAnimator)
    .slice()
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}

export function useScreenSession() {
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null)
  const [roomCode, setRoomCode] = useState<string | null>(null)
  const [stage, setStage] = useState<ScreenStage>('code')
  const [players, setPlayers] = useState<ScreenPlayer[]>([])
  // Équipes (N-04) : nombre réglé dans le salon, cumul calculé par le serveur
  const [teams, setTeams] = useState(0)
  const [rules, setRules] = useState<GameRules>(CLASSIC_RULES)
  const [teamScores, setTeamScores] = useState<Record<string, number> | null>(null)
  const [round, setRound] = useState<ScreenRound>(EMPTY_ROUND)
  const [choosingId, setChoosingId] = useState<string | null>(null)
  const [paused, setPaused] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Pourquoi la télé est revenue au code (salon fermé, écran détaché) : reste affiché
  // jusqu'au prochain jumelage, alors qu'un nouveau code efface `error`
  const [notice, setNotice] = useState<string | null>(null)
  const pairing = useRef<{ roomCode: string; token: string } | null>(null)
  const readySentFor = useRef<number | null>(null)
  const roundRef = useRef(round)
  roundRef.current = round

  const askCode = useCallback(() => {
    connectSocket().emit('screen:hello', {})
  }, [])

  useEffect(() => {
    const socket = connectSocket()
    // Podium affiché : joueurs, équipes et scores restent ceux de la partie jusqu'à la suivante
    let ended = false

    const applyRoomState = (state: {
      players?: ScreenPlayer[]
      phase?: string
      pause?: { reason: string } | null
      settings?: { teams?: number; rules?: Partial<GameRules> }
      teamScores?: Record<string, number> | null
      game?: RoomGame | null
    }) => {
      if (state.phase === 'playing') ended = false
      if (state.players && !ended) setPlayers(state.players)
      if (state.settings && !ended) {
        setTeams(state.settings.teams ?? 0)
        setRules({ ...CLASSIC_RULES, ...state.settings.rules })
      }
      if (state.teamScores !== undefined && !ended) setTeamScores(state.teamScores ?? null)
      if (state.pause !== undefined) setPaused(state.pause?.reason ?? null)
      const game = state.phase === 'playing' ? state.game : null
      if (game) setRound((r) => catchUp(r, game))
      setChoosingId(game?.themePick?.playerId ?? null)
      if (state.phase === 'waiting') setStage((s) => (s === 'end' ? s : 'lobby'))
    }

    const onConnect = () => {
      const p = pairing.current
      if (p) socket.emit('screen:rejoin', { roomCode: p.roomCode, screenToken: p.token })
      else socket.emit('screen:hello', {})
    }
    const onCode = (payload: { code: string; expiresAt: number }) => {
      setCode(payload)
      setError(null)
      announceScreenCode(payload.code)
    }
    const onPaired = (payload: {
      roomCode: string
      screenToken: string
      state?: Parameters<typeof applyRoomState>[0]
    }) => {
      pairing.current = { roomCode: payload.roomCode, token: payload.screenToken }
      setNotice(null)
      setRoomCode(payload.roomCode)
      setCode(null)
      setStage(payload.state?.phase === 'playing' ? 'game' : 'lobby')
      if (payload.state) applyRoomState(payload.state)
    }
    const onReleased = (payload?: { reason?: string }) => {
      if (pairing.current) {
        setNotice(
          payload?.reason === 'room-closed'
            ? 'Le salon est fermé. Pour la prochaine partie, l’hôte saisit ce nouveau code.'
            : 'L’écran a été détaché du salon.'
        )
      }
      pairing.current = null
      ended = false
      setRoomCode(null)
      setStage('code')
      setRound(EMPTY_ROUND)
      setPaused(null)
      socket.emit('screen:hello', {})
    }
    const onError = (payload: { code?: string; message?: string }) => {
      if (payload?.code === 'SCREEN_TOKEN_INVALID') onReleased({ reason: 'room-closed' })
      else if (payload?.message) setError(payload.message)
    }

    const startQuestion = (payload: {
      currentQuestion?: Question
      questions?: Question[]
      questionIndex?: number
    }) => {
      readySentFor.current = null
      ended = false
      setChoosingId(null)
      setStage('game')
      setRound({
        ...EMPTY_ROUND,
        questionIndex: payload.questionIndex ?? 0,
        total: payload.questions?.length ?? roundRef.current.total,
        question:
          payload.currentQuestion ?? payload.questions?.[payload.questionIndex ?? 0] ?? null,
      })
    }
    const onGo = (payload: { startedAt: number; durationMs: number; serverTime: number }) => {
      const remaining = payload.startedAt + payload.durationMs - payload.serverTime
      setRound((r) => ({ ...r, waitingForGo: false, deadline: Date.now() + remaining }))
    }
    const onSync = (payload: {
      timeRemainingMs: number
      questionIndex?: number
      phase?: 'guess' | 'reveal'
      revealRemainingMs?: number
    }) => {
      setRound((r) => {
        if (payload.questionIndex !== undefined && payload.questionIndex !== r.questionIndex) {
          return r
        }
        const isReveal = payload.phase === 'reveal'
        if (r.isReveal && !isReveal) return r
        const remainingMs = isReveal ? (payload.revealRemainingMs ?? 0) : payload.timeRemainingMs
        return { ...r, waitingForGo: false, isReveal, deadline: Date.now() + remainingMs }
      })
    }
    const onReveal = (payload: {
      durationMs?: number
      correctAnswer?: string
      acceptedAnswers?: string[]
      correctFields?: Record<string, string>
    }) => {
      setRound((r) => ({
        ...r,
        waitingForGo: false,
        isReveal: true,
        revealedAnswer: payload.correctAnswer ?? r.revealedAnswer,
        acceptedAnswers: payload.acceptedAnswers ?? [],
        correctFields: payload.correctFields ?? {},
        deadline: Date.now() + (payload.durationMs ?? 8000),
      }))
    }
    const onFound = (payload: {
      playerId: string
      field?: string | null
      questionIndex: number
    }) => {
      if (payload.field) return
      setRound((r) =>
        r.questionIndex === payload.questionIndex && !r.foundIds.includes(payload.playerId)
          ? { ...r, foundIds: [...r.foundIds, payload.playerId] }
          : r
      )
    }
    const onAnswered = ({ playerId, answered = true }: { playerId: string; answered?: boolean }) =>
      setRound((r) => {
        if (r.answeredIds.includes(playerId) === answered) return r
        const others = r.answeredIds.filter((id) => id !== playerId)
        return { ...r, answeredIds: answered ? [...others, playerId] : others }
      })
    // Règle « classique » : qui a trouvé n'est connu qu'à la validation
    const onValidated = (payload: {
      correctPlayers?: string[]
      players?: ScreenPlayer[]
      teamScores?: Record<string, number>
      playerAnswers?: Record<string, string>
      validatedAnswers?: Record<string, boolean>
      roundPoints?: Record<string, number>
      foundAt?: Record<string, number>
    }) => {
      if (payload.players) setPlayers(payload.players)
      if (payload.teamScores) setTeamScores(payload.teamScores)
      const ids = payload.correctPlayers ?? []
      setRound((r) => ({
        ...r,
        foundIds: ids.length ? [...new Set([...r.foundIds, ...ids])] : r.foundIds,
        playerAnswers: payload.playerAnswers ?? r.playerAnswers,
        validatedAnswers: payload.validatedAnswers ?? r.validatedAnswers,
        roundPoints: payload.roundPoints ?? r.roundPoints,
        foundAt: payload.foundAt ?? r.foundAt,
      }))
    }
    const onPausedEvt = (payload: { reason: string; remainingMs?: number }) => {
      setPaused(payload.reason)
      setRound((r) => ({
        ...r,
        frozenMs:
          payload.remainingMs ??
          (r.deadline !== null ? Math.max(0, r.deadline - Date.now()) : null),
      }))
    }
    const onResumed = (payload: { remainingMs?: number }) => {
      setPaused(null)
      setRound((r) => ({
        ...r,
        frozenMs: null,
        deadline:
          payload.remainingMs !== undefined
            ? Date.now() + payload.remainingMs
            : r.frozenMs !== null
              ? Date.now() + r.frozenMs
              : r.deadline,
      }))
    }
    const onEnd = (payload: {
      players?: ScreenPlayer[]
      teams?: { id: string; score: number }[]
    }) => {
      if (payload.players) setPlayers(payload.players)
      if (Array.isArray(payload.teams)) {
        setTeamScores(Object.fromEntries(payload.teams.map((t) => [t.id, t.score])))
      }
      ended = true
      setStage('end')
    }

    socket.on('connect', onConnect)
    socket.on('screen:code', onCode)
    socket.on('screen:paired', onPaired)
    socket.on('screen:released', onReleased)
    socket.on('error', onError)
    socket.on('room:state', applyRoomState)
    socket.on('game:start', startQuestion)
    socket.on('game:next', startQuestion)
    socket.on('game:go', onGo)
    socket.on('game:sync', onSync)
    socket.on('game:reveal', onReveal)
    socket.on('game:player-found', onFound)
    socket.on('game:answer-stored', onAnswered)
    socket.on('game:answers-validated', onValidated)
    socket.on('game:paused', onPausedEvt)
    socket.on('game:resumed', onResumed)
    socket.on('game:end', onEnd)
    if (socket.connected) onConnect()

    return () => {
      socket.off('connect', onConnect)
      socket.off('screen:code', onCode)
      socket.off('screen:paired', onPaired)
      socket.off('screen:released', onReleased)
      socket.off('error', onError)
      socket.off('room:state', applyRoomState)
      socket.off('game:start', startQuestion)
      socket.off('game:next', startQuestion)
      socket.off('game:go', onGo)
      socket.off('game:sync', onSync)
      socket.off('game:reveal', onReveal)
      socket.off('game:player-found', onFound)
      socket.off('game:answer-stored', onAnswered)
      socket.off('game:answers-validated', onValidated)
      socket.off('game:paused', onPausedEvt)
      socket.off('game:resumed', onResumed)
      socket.off('game:end', onEnd)
    }
  }, [])

  // Un code expiré est renouvelé tout seul
  useEffect(() => {
    if (!code) return
    const delay = Math.max(1000, code.expiresAt - Date.now())
    const timer = setTimeout(askCode, delay)
    return () => clearTimeout(timer)
  }, [code, askCode])

  /** Extrait chargé : l'écran est prêt (une fois par question) */
  const mediaReady = useCallback(() => {
    const index = roundRef.current.questionIndex
    if (!roomCode || readySentFor.current === index) return
    readySentFor.current = index
    connectSocket().emit('game:ready', { roomCode })
  }, [roomCode])

  return {
    code,
    roomCode,
    stage,
    players,
    teams,
    teamScores,
    rules,
    round,
    choosingId,
    paused,
    error,
    notice,
    mediaReady,
  }
}
