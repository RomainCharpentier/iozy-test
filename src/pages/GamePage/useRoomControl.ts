/**
 * Ce qui pilote la soirée autour de la manche (phase 6) : l'écran de salon relié
 * (N-03 : les téléphones deviennent des manettes), la pause (F-05) et l'animateur
 * (DR-10 : l'hôte qui ne joue pas voit la réponse). Ses propres écouteurs socket,
 * à part de Game.tsx, comme useSpeedRound.
 */
import { useCallback, useEffect, useState } from 'react'
import { getSocket } from '@/utils/socket'
import { soundManager } from '@/utils/sounds'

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

/** « Le dernier choisit » : qui choisit le thème du prochain extrait, et entre quoi */
export interface ThemePick {
  playerId: string
  themes: string[]
  durationMs: number
  remainingMs: number
}

interface PublicPlayer {
  id: string
  isHost?: boolean
  isAnimator?: boolean
}

interface RoomStatePayload {
  phase?: string
  players?: PublicPlayer[]
  screen?: { connected: boolean } | null
  pause?: RoomPause | null
  game?: { themePick?: ThemePick } | null
  settings?: { hostPlays?: boolean; teams?: number; lateJoin?: boolean }
  /** Équipes (N-04) : score cumulé par équipe, calculé par le serveur */
  teamScores?: Record<string, number> | null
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
  const [themePick, setThemePick] = useState<ThemePick | null>(null)
  const [isAnimator, setIsAnimator] = useState(false)
  const [animatorAnswer, setAnimatorAnswer] = useState<AnimatorAnswer | null>(null)
  const [teams, setTeams] = useState(0)
  const [lateJoin, setLateJoin] = useState(true)
  const [teamScores, setTeamScores] = useState<Record<string, number> | null>(null)

  useEffect(() => {
    const socket = getSocket()
    if (!socket || !roomCode) return

    // Écran de fin : équipes et scores restent ceux de la partie jusqu'à la suivante
    let ended = false

    const handleRoomState = (state: RoomStatePayload) => {
      if (state.phase === 'playing') ended = false
      if (state.screen !== undefined) setScreen(state.screen ?? null)
      if (state.pause !== undefined) setPause(state.pause ?? null)
      setThemePick((state.phase === 'playing' && state.game?.themePick) || null)
      if (state.settings) {
        if (!ended) setTeams(state.settings.teams ?? 0)
        setLateJoin(state.settings.lateJoin !== false)
      }
      if (state.teamScores !== undefined && !ended) setTeamScores(state.teamScores ?? null)
      const me = state.players?.find((p) => p.id === playerId)
      // Le serveur pose isAnimator (au réglage et au départ de chaque partie) : un hôte qui
      // reprend la main en cours de partie reste joueur, même si « J'anime » était réglé
      if (me) setIsAnimator(me.isAnimator === true)
    }
    const handlePaused = ({ reason }: { reason: PauseReason }) => {
      soundManager.play('pause')
      setPause({ reason, since: Date.now() })
    }
    const clearPick = () => setThemePick(null)
    const handleResumed = () => {
      soundManager.play('resume')
      setPause(null)
    }
    const handleAnimatorAnswer = (payload: AnimatorAnswer) => setAnimatorAnswer(payload)
    // Le cumul des équipes suit chaque validation et la fin de partie
    const handleTeamScores = (payload: { teamScores?: Record<string, number> | null }) => {
      if (payload?.teamScores) setTeamScores(payload.teamScores)
    }
    const handleGameEnd = (payload: { teams?: { id: string; score: number }[] }) => {
      ended = true
      setThemePick(null)
      if (Array.isArray(payload?.teams)) {
        setTeamScores(Object.fromEntries(payload.teams.map((t) => [t.id, t.score])))
      }
    }

    socket.on('room:state', handleRoomState)
    socket.on('game:paused', handlePaused)
    socket.on('game:resumed', handleResumed)
    socket.on('game:animator-answer', handleAnimatorAnswer)
    socket.on('game:answers-validated', handleTeamScores)
    socket.on('game:end', handleGameEnd)
    socket.on('game:start', clearPick)
    socket.on('game:next', clearPick)
    return () => {
      socket.off('game:answers-validated', handleTeamScores)
      socket.off('game:end', handleGameEnd)
      socket.off('game:start', clearPick)
      socket.off('game:next', clearPick)
      socket.off('room:state', handleRoomState)
      socket.off('game:paused', handlePaused)
      socket.off('game:resumed', handleResumed)
      socket.off('game:animator-answer', handleAnimatorAnswer)
    }
  }, [roomCode, playerId])

  // « Le dernier choisit » : c'est à lui de jouer, on l'appelle
  const myPick = themePick !== null && themePick.playerId === playerId
  useEffect(() => {
    if (myPick) soundManager.play('turn')
  }, [myPick])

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
    themePick,
    isAnimator,
    animatorAnswer,
    /** Nombre d'équipes réglé (0 = chacun pour soi) */
    teams,
    /** Faux : personne ne peut plus entrer une fois la partie lancée */
    lateJoin,
    teamScores,
    pauseGame: () => emit('game:pause'),
    resumeGame: () => emit('game:resume'),
    /** Écran perdu : on continue sans lui (le son revient sur chaque appareil) */
    continueWithoutScreen: () => {
      emit('screen:unpair')
      emit('game:resume')
    },
    pickTheme: (theme: string) => {
      if (roomCode) getSocket()?.emit('game:pick-theme', { roomCode, theme })
    },
    revealNow: () => emit('game:reveal-now'),
    /** Question suivante ; l'index évite qu'un double clic saute un extrait */
    nextQuestion: (questionIndex?: number) => {
      if (roomCode) getSocket()?.emit('game:next', { roomCode, questionIndex })
    },
  }
}

export type RoomControl = ReturnType<typeof useRoomControl>
