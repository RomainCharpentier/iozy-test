import { questionKey } from '@/services/extractService'
import type { RestoredAnswer } from '@/pages/GamePage/question/QuestionCard'
import gameStyles from '@/pages/GamePage/Game.module.scss'
import { useState, useRef, useEffect, useCallback } from 'react'
import GameTopBar from '@/pages/GamePage/ui/GameTopBar'
import RoundScreen from '@/pages/GamePage/ui/RoundScreen'
import GameChat from '@/pages/GamePage/ui/GameChat'
import ChatButton from '@/components/layout/ChatButton'
import EndScreen from '@/pages/GamePage/ui/EndScreen'
import LoadingScreen from '@/pages/GamePage/ui/LoadingScreen'
import LeaveGuard from '@/pages/GamePage/ui/LeaveGuard'
import QuitGameDialog from '@/pages/GamePage/ui/QuitGameDialog'
import GameAnnouncer from '@/pages/GamePage/ui/GameAnnouncer'
import type { PlayerResult } from '@/pages/GamePage/ui/GameAnnouncer'
import { useChatOpen } from '@/hooks/useChatOpen'
import { useMediaMuted } from '@/hooks/useMediaMuted'
import { useSetting } from '@/hooks/useSetting'
import { inviteLinkOf } from '@/lib/game/invite'
import { useAnswerSuggestions } from '@/pages/GamePage/question/useAnswerSuggestions'
import { useSpeedRound } from '@/pages/GamePage/useSpeedRound'
import { useEndOfGame } from '@/pages/GamePage/useEndOfGame'
import { useRoomControl } from '@/pages/GamePage/useRoomControl'
import { useLiveFeel } from '@/pages/GamePage/useLiveFeel'
import { teamStandings as computeTeamStandings } from '@/lib/game/teams'
import { rankPlayers } from '@/lib/game/podium'
import { isSurvival } from '@/lib/game/survival'
import { ThemePickChoice } from '@/pages/GamePage/ui/ThemePick'
import AnimatorPanel from '@/pages/GamePage/ui/AnimatorPanel'
import PauseOverlay from '@/pages/GamePage/ui/PauseOverlay'
import type { ReadyPlayers } from '@/pages/GamePage/question/readyStatus'
import type { FieldVerdict, Question } from '@/types'
import type { Player } from '@/lib/game/types'
import { useAccount } from '@/lib/account/GameAccount'
import {
  flagExtract,
  leaveRoom as leaveRoomOnServer,
  reportMediaError,
  submitAnswer,
  submitFields,
} from '@/lib/game/roomActions'
import { getSocket, connectSocket, setCurrentRoom } from '@/utils/socket'
import { saveResume } from '@/lib/game/resume'
import { getPlayerId } from '@/utils/playerId'
import { getDeviceSecret } from '@/utils/deviceSecret'
import { getSessionToken, setSessionToken } from '@/utils/sessionToken'
import { getLocalPlayerAvatar } from '@/utils/playerAvatar'
import { getSavedUsername, pickPlayerName } from '@/utils/playerName'
import { GameService, TIMING } from '@/services/gameService'
import { settingsService } from '@/services/settingsService'
import { toast } from 'sonner'
import { soundManager, type SoundName } from '@/utils/sounds'
import { revealSound } from '@/lib/game/revealSound'
import { useChatSound } from '@/hooks/useRoomSounds'
import ConnectionBanner from '@/components/common/ConnectionBanner'
import { MotionConfig } from 'motion/react'

// Marge appliquée à l'échéance reçue par game:sync : le champ se fige un peu avant la
// validation serveur plutôt qu'après (la dernière saisie part au gel du champ)
const SYNC_DEADLINE_MARGIN_MS = 300
// Révélation d'un serveur qui n'en dit pas la durée (A-05)
const DEFAULT_REVEAL_MS = 8000

interface GameProps {
  players: Player[]
  roomCode?: string | null
  /** Nom choisi au salon : repli si le serveur ne connaît plus le joueur */
  playerName?: string
  onEndGame: () => void
  /** Fin de partie : retour au salon, pour tout régler avant la suivante */
  onBackToLobby?: () => void
}

const listKeyOf = (questions: Question[] = []) => questions.map((q) => q.id || q.mediaUrl).join('|')

export default function Game({
  players,
  roomCode,
  playerName,
  onEndGame,
  onBackToLobby,
}: GameProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  // Règle « rapidité » (A-01) : essais jugés, « a trouvé », points de la manche
  const speed = useSpeedRound({
    roomCode: roomCode ?? null,
    enabled: true,
    questionIndex: currentQuestionIndex,
  })
  const isSpeedRef = useRef(speed.isSpeed)
  isSpeedRef.current = speed.isSpeed
  /** Ce que fera entendre la prochaine révélation, selon le verdict du serveur */
  const revealSoundRef = useRef<SoundName>('reveal')
  // Signaler un extrait : éditeurs et admins (le serveur vérifie)
  const isEditor = useAccount()?.editor === true
  const [flagged, setFlagged] = useState<number[]>([])
  const flag =
    isEditor && roomCode
      ? (index: number, fault?: string, value?: string) => {
          flagExtract(roomCode, index, fault, value)
          setFlagged((all) => (all.includes(index) ? all : [...all, index]))
        }
      : undefined
  // Fin de partie (phase 3) : récapitulatif et soirée
  const endOfGame = useEndOfGame({ enabled: true })
  // Phase 6 : écran du salon, pause, animateur
  const control = useRoomControl({ roomCode: roomCode ?? null, playerId: getPlayerId() })
  // Pause : les ticks du chrono s'arrêtent ; à la reprise, le début de phase est décalé
  // de la durée de la pause (game:sync réaligne ensuite le guess sur le serveur)
  const pausedRef = useRef(false)
  const pausedAtRef = useRef<number | null>(null)
  useEffect(() => {
    const paused = control.pause !== null
    if (paused && !pausedRef.current) {
      pausedRef.current = true
      pausedAtRef.current = Date.now()
    } else if (!paused && pausedRef.current) {
      pausedRef.current = false
      if (pausedAtRef.current !== null && phaseStartTimeRef.current !== null) {
        phaseStartTimeRef.current += Date.now() - pausedAtRef.current
      }
      pausedAtRef.current = null
      timerTickRef.current?.()
    }
  }, [control.pause])
  // Durée du reveal annoncée par le serveur (A-05 : 8 s fixes)
  const [revealSeconds, setRevealSeconds] = useState<number | undefined>(undefined)
  const [gamePlayers, setGamePlayers] = useState<Player[]>(players)
  // Petit chat et annonces de séries (« en feu »)
  const nameOfPlayer = (id: string) =>
    id === getPlayerId() ? 'Toi' : (gamePlayers.find((p) => p.id === id)?.name ?? 'Quelqu’un')
  const live = useLiveFeel({ roomCode: roomCode ?? null, nameOf: nameOfPlayer })
  useChatSound(live.messages)
  const animations = useSetting('animations')
  // Équipes (N-04) : le serveur calcule les scores, on ne fait que classer (calcul léger)
  const teamRanking = computeTeamStandings(gamePlayers, control.teams, control.teamScores)
  // Le chat s'ouvre par sa pastille ; ce qui s'est dit au salon est déjà lu
  const lastMessageSeq = live.messages.at(-1)?.seq ?? 0
  const { docked: chatDocked, open: chatOpen, setOpen: setChatOpen } = useChatOpen()
  const [chatSeen, setChatSeen] = useState(lastMessageSeq)
  const [showScore, setShowScore] = useState(false)
  const [isHost, setIsHost] = useState(true)
  const [gameStarted, setGameStarted] = useState(false)
  const [showQuitConfirm, setShowQuitConfirm] = useState(false)
  const mediaMuted = useMediaMuted()
  // Questions de la partie : envoyées par le serveur (game:start, game:next, room:state)
  const [gameQuestions, setGameQuestions] = useState<Question[]>([])
  const [timeRemaining, setTimeRemaining] = useState<number>(0)
  const [phase, setPhase] = useState<'guess' | 'reveal'>('guess')
  const phaseRef = useRef<'guess' | 'reveal'>('guess')
  const isRevealPhase = phase === 'reveal'
  // Index courant lisible par les handlers socket (pas de closure figée)
  const currentQuestionIndexRef = useRef(0)
  currentQuestionIndexRef.current = currentQuestionIndex
  const setQuestionIndex = (index: number) => {
    currentQuestionIndexRef.current = index
    setCurrentQuestionIndex(index)
  }
  // En ligne : index de la dernière question dont le serveur a validé les réponses
  // (game:answers-validated, game:reveal ou room:state après reconnexion)
  const validatedQuestionIndexRef = useRef<number | null>(null)
  const setIsRevealPhase = (v: boolean) => {
    // Une question validée par le serveur reste en reveal : un room:state, un game:sync ou
    // un tick de chrono ne doit jamais rendre le champ à nouveau modifiable (réponses figées).
    if (
      !v &&
      validatedQuestionIndexRef.current !== null &&
      validatedQuestionIndexRef.current === currentQuestionIndexRef.current
    ) {
      return
    }
    const p = v ? 'reveal' : 'guess'
    setPhase(p)
    phaseRef.current = p
  }
  const questionsRef = useRef<Question[]>([])
  const mediaStartTimeRef = useRef<number | null>(null) // Timestamp quand le média commence vraiment à jouer
  const isTransitioningRef = useRef(false)
  const timerIntervalRef = useRef<number | null>(null)
  const goFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const readyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Dernier calcul du chrono : relancé au retour au premier plan (intervalles ralentis en fond)
  const timerTickRef = useRef<(() => void) | null>(null)
  // game:sync (reconnexion / arrivée en cours de question) : échéance locale du guess
  const syncedDeadlineRef = useRef<{ questionIndex: number; deadline: number } | null>(null)
  // Réponse du joueur pour la question en cours (contenu du champ transmis) et accusés
  // game:answer-stored : « en cours d'envoi » tant que tous les envois ne sont pas confirmés
  const lastAnswerRef = useRef<string | null>(null)
  // L'extrait auquel elle répond : `game:start` le redonne après une coupure
  const answeredQuestionRef = useRef<string | null>(null)
  // Réponse rendue par le serveur après un rechargement en devinette
  const [restoredAnswer, setRestoredAnswer] = useState<RestoredAnswer | null>(null)
  // Champs à deviner en plus du titre (artiste…) : dernières valeurs envoyées, renvoyées à la reconnexion
  const lastFieldsRef = useRef<Record<string, string>>({})
  const answerSyncRef = useRef({ sent: 0, acked: 0 })
  const [answerAckPending, setAnswerAckPending] = useState(false)
  const [fatalError, setFatalError] = useState<string | null>(null)
  const phaseStartTimeRef = useRef<number | null>(null) // Timestamp du début de la phase actuelle (guess ou reveal)
  const gameDurationMsRef = useRef<number | null>(null)
  const revealStartTimeRef = useRef<number | null>(null) // Pour sync serveur (multi)
  const gameEndedRef = useRef<boolean>(false)
  // « Rejouer » envoyé, en attente du game:start (ou d'un refus) du serveur
  const restartPendingRef = useRef(false)
  const successSoundPlayedRef = useRef<boolean>(false) // Pour éviter que le son de fin joue plusieurs fois
  const lastSkipVoteTimeRef = useRef<number>(0) // Pour le debounce
  const [waitingForGo, setWaitingForGo] = useState<boolean>(true)
  const mediaReadyRef = useRef<boolean>(false) // Indique si le média est préchargé
  // Index de la question dont le média est chargé ici, même si game:ready n'a pas pu partir
  // (coupure) ; survit à resetQuestionState pour la même question
  const mediaLoadedIndexRef = useRef<number | null>(null)
  // Joueurs prêts pour une question (room:state) : l'écran de chargement dit qui on attend
  const [readyPlayers, setReadyPlayers] = useState<ReadyPlayers | null>(null)
  const [gameStep, setGameStep] = useState<string>('loading') // Étape actuelle: loading, ready, starting, playing
  const gameStepRef = useRef('loading')
  gameStepRef.current = gameStep
  const [skipVotes, setSkipVotes] = useState<Set<string>>(new Set()) // Joueurs qui ont voté skip
  const [correctPlayers, setCorrectPlayers] = useState<Set<string>>(new Set()) // Joueurs qui ont répondu correctement (pour surlignage vert)
  const [answeredPlayers, setAnsweredPlayers] = useState<Set<string>>(new Set()) // Joueurs ayant soumis pendant la phase guess
  const toggleChat = (open: boolean) => {
    setChatSeen(lastMessageSeq)
    setChatOpen(open)
  }
  // Sur téléphone, le tiroir couvre la réponse : il se ferme quand on se remet à deviner
  const guessing = !waitingForGo && !isRevealPhase
  useEffect(() => {
    if (guessing && window.matchMedia?.('(max-width: 767px), (max-height: 499px)').matches) {
      toggleChat(false)
    }
  }, [guessing])
  // Le tiroir couvrirait le podium
  useEffect(() => {
    if (showScore && !chatDocked) toggleChat(false)
  }, [showScore])
  const [validatedAnswers, setValidatedAnswers] = useState<Record<string, boolean>>({}) // Réponses validées par le serveur (mode multijoueur)
  const [playerAnswers, setPlayerAnswers] = useState<Record<string, string>>({}) // Réponses des joueurs
  // Champs de la question révélés au reveal (artiste, année…) et résultat de chaque joueur,
  // associés à l'index de leur question comme `revealedAnswer`
  const [revealFields, setRevealFields] = useState<{
    questionIndex: number
    correct?: Record<string, string>
    validated?: Record<string, Record<string, FieldVerdict>>
  } | null>(null)
  const mergeRevealFields = (
    questionIndex: number | undefined,
    patch: {
      correct?: Record<string, string>
      validated?: Record<string, Record<string, FieldVerdict>>
    }
  ) => {
    if (questionIndex === undefined) return
    setRevealFields((prev) => ({
      ...(prev?.questionIndex === questionIndex ? prev : {}),
      ...patch,
      questionIndex,
    }))
  }
  // Bonne réponse envoyée par le serveur au reveal, associée à l'index de sa question
  // (les handlers socket ne lisent pas currentQuestionIndex : pas de closure figée)
  const [revealedAnswer, setRevealedAnswer] = useState<{
    questionIndex: number
    answer: string
    accepted?: string[]
  } | null>(null)
  const { titles: answerSuggestions, artists: artistSuggestions } =
    useAnswerSuggestions(gameQuestions)

  // La liste d'extraits de la partie en cours. « Le dernier choisit » et la fin d'une « Survie »
  // la changent en route : seul `game:start` décide qu'une autre partie commence.
  const gameListRef = useRef('')
  const gameInstanceKeyRef = useRef<number>(0)
  /** Dernière seconde comptée à voix haute (3, 2, 1) */
  const lastTickRef = useRef<number | null>(null)
  const countdownEndPlayedRef = useRef<boolean>(false)
  // Dernier nom connu du joueur local (lu par les handlers socket : ref, pas de closure figée).
  // Priorité au nom vu dans room:state (source de vérité serveur), puis au nom du lobby.
  const myNameRef = useRef<string | undefined>(
    pickPlayerName(players.find((p) => p.id === getPlayerId())?.name, playerName)
  )
  useEffect(() => {
    if (!myNameRef.current) myNameRef.current = pickPlayerName(playerName)
  }, [playerName])

  // Suivi de la réponse : à remettre à zéro à chaque nouvelle question (refs + setter stables,
  // utilisable depuis les handlers socket)
  const currentExtract = () => {
    const question = questionsRef.current[currentQuestionIndexRef.current]
    return question ? questionKey(question) : undefined
  }

  // Le rang compte aussi : une autre partie peut reprendre le même extrait ailleurs
  const currentQuestionKey = () => `${currentQuestionIndexRef.current}:${currentExtract() ?? ''}`

  const resetAnswerTracking = () => {
    lastAnswerRef.current = null
    answeredQuestionRef.current = null
    lastFieldsRef.current = {}
    setRestoredAnswer(null)
    answerSyncRef.current = { sent: 0, acked: 0 }
    setAnswerAckPending(false)
  }

  const resetGameState = useCallback(() => {
    setQuestionIndex(0)
    validatedQuestionIndexRef.current = null
    syncedDeadlineRef.current = null
    resetAnswerTracking()
    setShowScore(false)
    setPhase('guess')
    phaseRef.current = 'guess'
    setTimeRemaining(0)
    setWaitingForGo(true)
    setGameStep('loading')
    setSkipVotes(new Set())
    setCorrectPlayers(new Set())
    setAnsweredPlayers(new Set())
    setValidatedAnswers({})
    setPlayerAnswers({})
    setRevealedAnswer(null)
    setRevealFields(null)

    gameEndedRef.current = false
    successSoundPlayedRef.current = false
    isTransitioningRef.current = false
    mediaReadyRef.current = false
    mediaLoadedIndexRef.current = null
    setReadyPlayers(null)
    mediaStartTimeRef.current = null
    lastTickRef.current = null
    countdownEndPlayedRef.current = false
    phaseStartTimeRef.current = null
    gameDurationMsRef.current = null
    revealStartTimeRef.current = null
    lastSkipVoteTimeRef.current = 0

    clearTimerInterval()
    clearGoFallback()

    setGamePlayers(players.map((p) => ({ ...p, score: 0 })))
  }, [players])
  // Version courante pour les handlers socket (leur effet n'est pas relancé à chaque rendu)
  const resetGameStateRef = useRef(resetGameState)
  resetGameStateRef.current = resetGameState

  useEffect(() => {
    if (gameQuestions.length === 0) return
    questionsRef.current = gameQuestions

    if (currentQuestionIndex >= gameQuestions.length) {
      setCurrentQuestionIndex(0)
    }
    if (!gameEndedRef.current) {
      setShowScore(false)
    }
    isTransitioningRef.current = false
  }, [gameQuestions])

  useEffect(() => {
    if (gameQuestions.length === 0) return
    if (showScore) return
    if (isTransitioningRef.current) return
    if (gameEndedRef.current) return // Ne pas continuer si la partie est déjà terminée

    const isBeyondLastQuestion = currentQuestionIndex >= gameQuestions.length

    if (isBeyondLastQuestion) {
      // Index au-delà de la dernière question : partie terminée
      gameEndedRef.current = true
      clearTimerInterval() // Arrêter le timer
      const timeoutId = window.setTimeout(() => {
        if (!isTransitioningRef.current && gameEndedRef.current) {
          setShowScore(true)
        }
      }, TIMING.REVEAL_DELAY)

      return () => clearTimeout(timeoutId)
    }
  }, [currentQuestionIndex, gameQuestions.length, showScore])

  // Initialiser timeRemaining avant le démarrage du média
  useEffect(() => {
    const q = gameQuestions[currentQuestionIndex]
    if (q && phaseStartTimeRef.current === null && !showScore) {
      // L'éclair a son chrono, sous le minimum d'un salon (8 s)
      const limit =
        q.variant === 'flash' && q.timeLimit
          ? q.timeLimit
          : GameService.validateTimeLimit(q.timeLimit)
      // Arrivée ou rechargement en pleine question : le temps restant du serveur
      const synced = syncedDeadlineRef.current
      setTimeRemaining(
        synced?.questionIndex === currentQuestionIndex
          ? Math.max(0, (synced.deadline - Date.now()) / 1000)
          : limit
      )
    }
  }, [currentQuestionIndex, gameQuestions, showScore])

  const leaveRoom = () => {
    leaveRoomOnServer(roomCode ?? null)
  }

  const handleMediaReady = useCallback(() => {
    if (!roomCode) {
      return
    }

    // Retenu même hors connexion : room:rejoin renverra game:ready (resendReadyIfLoaded)
    mediaLoadedIndexRef.current = currentQuestionIndexRef.current

    // Éviter d'envoyer plusieurs fois game:ready pour le même média
    if (mediaReadyRef.current) {
      return
    }

    const socket = getSocket()
    if (!socket?.connected) {
      console.error('[Game] handleMediaReady: Socket non connecté!', {
        socket: !!socket,
        connected: socket?.connected,
      })
      return
    }

    // Vérifier que le joueur est bien dans la room avant d'envoyer game:ready
    // Si le joueur n'est pas dans la room, le serveur ne pourra pas le trouver
    // On attend un peu pour laisser le temps au socket de rejoindre la room
    const readyIndex = currentQuestionIndexRef.current
    const checkAndSendReady = () => {
      readyTimeoutRef.current = null
      // Partie finie ou question passée entre-temps : ce « prêt » ne vaut plus rien
      if (gameEndedRef.current || currentQuestionIndexRef.current !== readyIndex) return
      // Toujours marquer le média comme prêt et envoyer "ready" au serveur
      // même si on attend le signal "go" - c'est nécessaire pour la synchronisation
      mediaReadyRef.current = true

      socket.emit('game:ready', { roomCode })
    }

    // Attendre un peu pour s'assurer que le socket est dans la room
    // (room:rejoin peut prendre un peu de temps). Annulé au démontage.
    if (readyTimeoutRef.current !== null) clearTimeout(readyTimeoutRef.current)
    readyTimeoutRef.current = setTimeout(checkAndSendReady, 500)

    // Si le signal "go" a déjà été reçu, programmer le démarrage du média au bon moment
    // (cela sera géré dans handleGameGo)
  }, [roomCode])

  const handleMediaStart = () => startClock(true)

  const startClock = (announce = false) => {
    // Le média commence vraiment à jouer maintenant
    // C'est le bon moment pour démarrer le timer (durée annoncée par le serveur)
    if (!gameDurationMsRef.current) {
      console.warn('[Game] startClock: gameDurationMsRef non disponible')
      return
    }
    const durationMs = gameDurationMsRef.current

    const now = Date.now()
    mediaStartTimeRef.current = now
    mediaReadyRef.current = true

    // Le temps restant est celui du serveur (game:go, ou game:sync en cours de question) : il
    // n'attend pas un lecteur lent, et la réponse tombait avant la fin du chrono affiché
    let startedAt = now
    const synced = syncedDeadlineRef.current
    if (synced && synced.questionIndex === currentQuestionIndexRef.current) {
      startedAt = synced.deadline - durationMs
    }

    setIsRevealPhase(false)
    lastTickRef.current = null
    countdownEndPlayedRef.current = false

    // Initialiser le temps restant correctement AVANT de démarrer le timer
    const initialRemaining = Math.max(0, (startedAt + durationMs - now) / 1000)
    setTimeRemaining(initialRemaining)

    // Démarrer le timer maintenant que le média joue vraiment
    startTimerCalculation(startedAt, durationMs, announce)
  }

  // Nettoyer le timer de calcul du temps restant
  const clearTimerInterval = () => {
    if (timerIntervalRef.current !== null) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }
  }

  // Repli du « go » (chrono lancé sans onMediaStart) : annulé à la question suivante, à la
  // fin de partie et au démontage, sinon il lançait un chrono (son + intervalle sans fin)
  // après le départ du joueur ou sur la question d'après
  const clearGoFallback = () => {
    if (goFallbackRef.current !== null) {
      clearTimeout(goFallbackRef.current)
      goFallbackRef.current = null
    }
  }

  const startTimerCalculation = (startedAt: number, durationMs: number, announce: boolean) => {
    // Éviter le double démarrage du timer
    if (phaseStartTimeRef.current !== null && gameDurationMsRef.current !== null) {
      return
    }

    clearTimerInterval()
    // Signal du début de la devinette, pas pour qui revient en pleine manche
    if (announce) soundManager.play('go')

    // Réinitialiser les états au démarrage du timer
    setIsRevealPhase(false)

    phaseStartTimeRef.current = startedAt
    gameDurationMsRef.current = durationMs

    // Calculer depuis startedAt (chrono lancé par le média, ou repli du « go »)
    const updateTimer = () => {
      if (gameEndedRef.current || pausedRef.current) {
        return
      }

      if (phaseStartTimeRef.current === null || gameDurationMsRef.current === null) {
        return
      }

      const clientNow = Date.now()

      // Si on est en phase reveal, calculer le temps restant (utiliser phaseRef pour éviter closure stale)
      if (phaseRef.current === 'reveal') {
        // phaseStartTimeRef.current est le timestamp client du début du chrono (chrono à la durée complète)
        // Le chrono compte depuis ce moment jusqu'à 0 ; le serveur décide de la suite (game:next)
        const elapsed = Math.max(0, clientNow - phaseStartTimeRef.current)
        const revealRemaining = Math.max(0, (gameDurationMsRef.current - elapsed) / 1000)

        setTimeRemaining(revealRemaining)
        setIsRevealPhase(true)
        return
      }

      // Phase guess : calculer le temps écoulé depuis le début de la question
      // phaseStartTimeRef.current est maintenant un timestamp client (pas serveur)
      // donc on peut le comparer directement avec clientNow
      const elapsed = Math.max(0, clientNow - phaseStartTimeRef.current)
      const remaining = Math.max(0, (gameDurationMsRef.current - elapsed) / 1000)

      if (
        remaining <= TIMING.COUNTDOWN_WARNING_THRESHOLD &&
        remaining > 0.5 &&
        Math.ceil(remaining) !== lastTickRef.current
      ) {
        lastTickRef.current = Math.ceil(remaining)
        if (settingsService.getSetting('tickSound')) soundManager.play('tick')
      }
      // Son de fin de chrono : seul effet de bord ici (pas de transition de phase). Le
      // passage de phase lui-même reste piloté par le serveur (game:answers-validated, game:reveal).
      if (remaining <= 0.5 && !countdownEndPlayedRef.current) {
        countdownEndPlayedRef.current = true
        soundManager.play('timeUp')
      }

      setTimeRemaining(remaining)

      // isRevealPhase devient true seulement quand le temps de guess est complètement écoulé
      // On accepte aussi remaining <= 0.5 pour gérer les cas où le serveur passe à la question suivante
      // avant que le timer client ne soit complètement terminé (le serveur peut avoir un léger délai)
      const hasFullyElapsed = elapsed >= gameDurationMsRef.current || remaining <= 0.5
      const newIsRevealPhase =
        hasFullyElapsed && phaseStartTimeRef.current !== null && gameDurationMsRef.current !== null

      setIsRevealPhase(newIsRevealPhase)
    }

    // Mettre à jour immédiatement
    updateTimer()
    timerTickRef.current = updateTimer

    // Programmer les mises à jour régulières
    // Ne démarrer le timer que s'il n'est pas déjà en cours
    if (timerIntervalRef.current === null) {
      timerIntervalRef.current = window.setInterval(updateTimer, 100)
    }
  }

  useEffect(() => {
    if (!roomCode) return

    // connectSocket est idempotent : réutilise le singleton (connecté ou en cours de connexion)
    const socket = connectSocket()

    const playerId = getPlayerId()
    // Room active : room:rejoin sera émis automatiquement à chaque reconnexion (utils/socket.ts)
    setCurrentRoom(roomCode)
    // L'onglet retient son salon : un rechargement y ramène (A-13, GamePage)
    saveResume(roomCode, myNameRef.current)

    // Fermer ou recharger l'onglet : beforeunload ne fait que demander confirmation
    // (le joueur peut encore choisir « Rester »). Ni l'un ni l'autre ne quitte le salon :
    // le socket se ferme avec la page, le serveur garde la place et le score pendant sa
    // période de grâce (20 s), et un rechargement s'y raccroche (A-13). Un onglet fermé
    // pour de bon libère la place à la fin de la grâce. Quitter se fait par « Quitter ».
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Au podium, plus rien à perdre
      if (gameEndedRef.current) return
      // Note: Les navigateurs modernes ignorent le message personnalisé
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)

    // Les handlers sont branchés même si le socket n'est pas encore connecté :
    // les emits ci-dessous sont mis en tampon par socket.io jusqu'à la connexion

    // Remise à zéro propre à une question (nouvelle question, ou question manquée pendant
    // une coupure : game:start reçu avec un autre index)
    const resetQuestionState = () => {
      isTransitioningRef.current = false
      setShowScore(false)
      setValidatedAnswers({})
      setPlayerAnswers({})
      setWaitingForGo(true)
      mediaReadyRef.current = false
      setGameStep('loading')
      clearTimerInterval()
      setIsRevealPhase(false)
      setTimeRemaining(0) // Reste à 0 jusqu'à ce que le média démarre
      mediaStartTimeRef.current = null
      // Réinitialiser les refs du timer pour éviter les valeurs résiduelles
      revealStartTimeRef.current = null
      phaseStartTimeRef.current = null
      gameDurationMsRef.current = null
      setSkipVotes(new Set())
      setCorrectPlayers(new Set())
      setAnsweredPlayers(new Set())
      // Même extrait encore en chargement (coupure avant le « go ») : la saisie reste valable
      if (answeredQuestionRef.current !== currentQuestionKey()) resetAnswerTracking()
      // Réinitialiser le debounce pour permettre le skip sur la nouvelle question
      lastSkipVoteTimeRef.current = 0
    }

    // Reconnexion pendant le chargement : le média de cette question est déjà prêt et ne le
    // signalera plus (QuestionCard ne réémet pas), et un game:ready parti pendant la coupure a
    // été ignoré par le serveur. Le renvoyer, sinon la salle attend ce joueur sans fin.
    const resendReadyIfLoaded = () => {
      if (gameEndedRef.current) return
      if (mediaLoadedIndexRef.current !== currentQuestionIndexRef.current) return
      // Extrait déjà lancé : le « go » est passé
      if (mediaStartTimeRef.current !== null || phaseStartTimeRef.current !== null) return
      if (!socket.connected) return
      mediaReadyRef.current = true
      socket.emit('game:ready', { roomCode })
    }

    // Une question a été validée par le serveur : phase reveal définitive pour elle
    const markQuestionValidated = (questionIndex: number) => {
      validatedQuestionIndexRef.current = questionIndex
      if (questionIndex === currentQuestionIndexRef.current) {
        setIsRevealPhase(true)
      }
    }

    const handleRoomState = (state: {
      phase?: string
      players?: Player[]
      finalPlayers?: Player[] | null
      questions?: Question[]
      game?: {
        step?: string
        questionIndex?: number
        readyPlayers?: string[]
        answeredPlayers?: string[]
        correctAnswer?: string
        acceptedAnswers?: string[]
        correctFields?: Record<string, string>
        validatedFields?: Record<string, Record<string, FieldVerdict>>
        validatedAnswers?: Record<string, boolean>
        playerAnswers?: Record<string, string>
        durationMs?: number
      }
    }) => {
      if (state.players?.length) {
        const current = state.players
        // Écran de fin : le classement reste celui de la partie, même si quelqu'un part ou arrive.
        // Lu ici, pas dans le setter : React peut l'appeler plus tard, la partie marquée finie.
        const frozen = gameEndedRef.current && state.phase !== 'playing'
        // Rechargé sur l'écran de fin : `finalPlayers` garde aussi ceux qui sont partis
        const final = state.phase === 'finished' ? state.finalPlayers : null
        setGamePlayers((prev) => {
          const ranked = final?.length ? final : frozen ? prev : []
          return ranked.length
            ? ranked.map((p) => {
                // Le score reste ; l'apparence suit (une pièce gagnée se porte ici même)
                const now = current.find((c) => c.id === p.id)
                return { ...p, isHost: !!now?.isHost, look: now ? now.look : p.look }
              })
            : current
        })
        const myPlayer = state.players.find((p: Player) => p.id === playerId)
        setIsHost(myPlayer?.isHost || false)
        myNameRef.current = pickPlayerName(myPlayer?.name, myNameRef.current)
      }

      if (state.questions?.length) {
        setGameQuestions(state.questions)
        questionsRef.current = state.questions
      }

      if (state.game && state.phase === 'playing') {
        setGameStarted(true)
        // Ne pas réinitialiser showScore si la partie est terminée
        // (cela peut arriver si room:state est reçu après game:end)
        if (!gameEndedRef.current) {
          setShowScore(false)
        }

        const newGameStep = state.game.step || 'loading'
        const questionIndex: number | undefined = state.game.questionIndex
        if (Array.isArray(state.game.readyPlayers) && questionIndex !== undefined) {
          setReadyPlayers({ questionIndex, playerIds: state.game.readyPlayers })
        }
        // room:state est diffusé à chaque arrivée/départ/reconnexion d'un joueur : s'il
        // décrit la question déjà en cours de lecture ici, ne rien réinitialiser (sinon le
        // chrono repassait à 0 et le champ redevenait modifiable pendant le reveal).
        const alreadyPlayingThisQuestion =
          gameStepRef.current === 'playing' &&
          newGameStep === 'playing' &&
          (questionIndex === undefined || questionIndex === currentQuestionIndexRef.current)

        setGameStep(newGameStep)

        if (questionIndex !== undefined && questionIndex !== currentQuestionIndexRef.current) {
          // Question différente (arrivée en cours de partie, game:next manqué pendant une
          // coupure) : repartir d'un état de question vierge
          setQuestionIndex(questionIndex)
          if (!gameEndedRef.current) resetQuestionState()
        }

        // Qui a répondu (jamais quoi), pour qui recharge en pleine manche
        if (state.game.answeredPlayers) {
          setAnsweredPlayers(new Set(state.game.answeredPlayers))
        }

        // Réponse présente seulement après validation (reconnexion pendant le reveal)
        if (
          typeof state.game.correctAnswer === 'string' &&
          state.game.questionIndex !== undefined
        ) {
          setRevealedAnswer({
            questionIndex: state.game.questionIndex,
            answer: state.game.correctAnswer,
            accepted: state.game.acceptedAnswers,
          })
        }

        // Champs révélés (reconnexion pendant le reveal)
        if (state.game.correctFields && state.game.questionIndex !== undefined) {
          mergeRevealFields(state.game.questionIndex, {
            correct: state.game.correctFields,
            validated: state.game.validatedFields,
          })
        }

        // Réponses déjà validées (reconnexion pendant le reveal) : rester figé en reveal
        if (state.game.validatedAnswers?._validated === true && questionIndex !== undefined) {
          const { _validated, ...validated } = state.game.validatedAnswers
          if (questionIndex === currentQuestionIndexRef.current) {
            setValidatedAnswers(validated)
            setCorrectPlayers(new Set(Object.keys(validated).filter((id) => validated[id])))
            if (state.game.playerAnswers) setPlayerAnswers(state.game.playerAnswers)
          }
          markQuestionValidated(questionIndex)
        }

        if (alreadyPlayingThisQuestion) {
          return
        }

        // Stocker durationMs pour que handleMediaStart puisse l'utiliser
        if (state.game.durationMs && phaseStartTimeRef.current === null) {
          gameDurationMsRef.current = state.game.durationMs
        }

        if (newGameStep === 'playing') {
          // En mode multijoueur, ne pas démarrer le timer ici
          // Le timer sera démarré dans handleMediaStart quand le média commence vraiment à jouer
          setWaitingForGo(false)
          setIsRevealPhase(false)
          // Sera mis à jour dans handleMediaStart ; déjà lancé, il garde sa valeur (en pause,
          // aucun tick ne la rendrait)
          if (phaseStartTimeRef.current === null) {
            setTimeRemaining((gameDurationMsRef.current ?? 0) / 1000)
          }
        } else {
          setWaitingForGo(true)
        }
      } else if (state.phase === 'waiting') {
        setGameStarted(false)
        clearTimerInterval()
      } else if (state.phase === 'finished') {
        // Partie finie annoncée par room:state seul (game:end manqué pendant une coupure) :
        // même effet que game:end, pour que le game:start de « Rejouer » soit bien traité
        // comme une nouvelle partie (resetGameState) et non comme une suite de l'ancienne
        gameEndedRef.current = true
        clearGoFallback()
        setShowScore(true)
        // Rechargé sur l'écran de fin : sans ça, le rendu reste sur « En attente du démarrage »
        setGameStarted(true)
        clearTimerInterval()
      } else {
        clearTimerInterval()
      }
    }

    const handleGameStarted = ({
      questions: serverQuestions,
      questionIndex,
      players: updatedPlayers,
    }: {
      currentQuestion: Question
      questions?: Question[]
      questionIndex: number
      players?: Player[]
      startedAt?: number
      durationMs?: number
    }) => {
      restartPendingRef.current = false
      // Un game:start reçu après la fin d'une partie est forcément une nouvelle partie
      // (« Rejouer » / « Changer les thèmes » de l'hôte). Ne pas compter sur un changement
      // de la liste des questions : le nouveau tirage peut être identique à l'ancien.
      // Sans fin reçue (coupure), une autre liste la révèle.
      const list = listKeyOf(serverQuestions)
      const otherList = gameListRef.current !== '' && list !== '' && gameListRef.current !== list
      if (list) gameListRef.current = list
      if (gameEndedRef.current || otherList) {
        resetGameStateRef.current()
        gameInstanceKeyRef.current += 1
        setFlagged([])
      }

      if (serverQuestions?.length) {
        setGameQuestions(serverQuestions)
        questionsRef.current = serverQuestions
      } else {
        console.error('[Game] handleGameStarted: Aucune question reçue!')
      }

      if (updatedPlayers?.length) {
        setGamePlayers(updatedPlayers)
      }

      // Resynchronisation (room:rejoin après une coupure) sur la question déjà en cours :
      // garder le chrono, la phase et la saisie ; game:sync réalignera le temps restant.
      const isResync =
        questionIndex === currentQuestionIndexRef.current &&
        (phaseStartTimeRef.current !== null ||
          mediaStartTimeRef.current !== null ||
          phaseRef.current === 'reveal')
      if (isResync) {
        setGameStarted(true)
        return
      }

      setQuestionIndex(questionIndex)
      setGameStarted(true)
      // Nouvelle partie, arrivée en cours de partie ou question manquée pendant une coupure
      resetQuestionState()
      // Même question encore en chargement (reconnexion avant le « go ») : média déjà prêt
      resendReadyIfLoaded()
    }

    // Le serveur ignore une réponse reçue avant le départ du chrono, en pause, ou émise
    // pendant une coupure (elle part avant room:rejoin) : on la renvoie au départ, à la
    // reprise et à la reconnexion, tant que la question n'est pas validée.
    const resendAnswer = () => {
      if (phaseRef.current !== 'guess') return
      if (validatedQuestionIndexRef.current === currentQuestionIndexRef.current) return
      const hasFields = Object.keys(lastFieldsRef.current).length > 0
      if (lastAnswerRef.current === null && !hasFields) return
      answerSyncRef.current = {
        sent: (lastAnswerRef.current !== null ? 1 : 0) + (hasFields ? 1 : 0),
        acked: 0,
      }
      setAnswerAckPending(true)
      if (lastAnswerRef.current !== null) {
        submitAnswer(
          roomCode,
          currentQuestionIndexRef.current,
          currentExtract(),
          lastAnswerRef.current
        )
      }
      if (hasFields) {
        submitFields(
          roomCode,
          currentQuestionIndexRef.current,
          currentExtract(),
          lastFieldsRef.current
        )
      }
    }

    const handleGameGo = ({
      durationMs,
      startedAt = 0,
      serverTime = startedAt,
    }: {
      durationMs: number
      startedAt?: number
      serverTime?: number
    }) => {
      // Ne pas réinitialiser showScore si la partie est terminée
      if (gameEndedRef.current) {
        return
      }

      gameDurationMsRef.current = durationMs
      syncedDeadlineRef.current = {
        questionIndex: currentQuestionIndexRef.current,
        deadline: Date.now() + startedAt - serverTime + durationMs,
      }
      resendAnswer()

      // Démarrer immédiatement (pas de synchronisation complexe)
      setWaitingForGo(false)
      setGameStep('playing')

      // Réinitialiser les états - le timer sera démarré dans handleMediaStart
      setIsRevealPhase(false)
      mediaStartTimeRef.current = null
      // Le temps entier en attendant le son : 0 se lisait « c'est fini »
      setTimeRemaining(durationMs / 1000)

      // Fallback : si handleMediaStart n'est pas appelé dans les 3 secondes, démarrer le timer quand même.
      // Une fois le média lancé, le garde ci-dessous le rend inopérant ; il est aussi annulé
      // à la question suivante, à la fin de partie et au démontage (clearGoFallback).
      clearGoFallback()
      goFallbackRef.current = setTimeout(() => {
        goFallbackRef.current = null
        if (
          !gameEndedRef.current &&
          mediaStartTimeRef.current === null &&
          gameDurationMsRef.current &&
          phaseStartTimeRef.current === null
        ) {
          console.warn('[Game] Fallback: onMediaStart pas appelé après 3s, démarrage du timer')
          handleMediaStart()
        }
      }, 3000)
    }

    const handleNextQuestion = ({
      questions: serverQuestions,
      questionIndex,
    }: {
      currentQuestion?: Question
      questions?: Question[]
      questionIndex: number
      durationMs?: number
    }) => {
      // Ne pas réinitialiser showScore si la partie est terminée
      // (cela peut arriver si game:next est reçu après game:end à cause d'un problème de timing)
      if (gameEndedRef.current) {
        return
      }

      if (serverQuestions?.length) {
        setGameQuestions(serverQuestions)
        questionsRef.current = serverQuestions
        gameListRef.current = listKeyOf(serverQuestions)
      }

      clearGoFallback()
      setQuestionIndex(questionIndex)
      // Le composant QuestionCard est remonté (clé = index) : saisie et envoi en attente
      // de la question précédente sont abandonnés
      resetQuestionState()
      soundManager.play(questionsRef.current[questionIndex]?.variant ? 'special' : 'next')
    }

    const handleGameEnded = ({ players: finalPlayers }: { players: Player[] }) => {
      // Marquer que la partie est terminée AVANT tout autre changement d'état
      gameEndedRef.current = true

      // S'assurer que le timer est arrêté avant de changer l'état
      clearGoFallback()
      clearTimerInterval()

      // Mettre à jour les joueurs
      setGamePlayers(finalPlayers)

      // Réinitialiser le debounce
      lastSkipVoteTimeRef.current = 0

      // Utiliser un setTimeout pour s'assurer que showScore est mis à true après tous les autres setters
      // et après que tous les autres useEffect/handlers aient fini
      setTimeout(() => {
        if (gameEndedRef.current) {
          setShowScore(true)
        }
      }, 200)
    }

    // Repli room:join (joueur inconnu du serveur ou room:rejoin sans réponse), émis une seule fois.
    // Toujours avec le vrai nom : sans nom connu, on n'en envoie pas (le serveur garde le nom
    // d'un joueur existant et n'applique son défaut qu'à un nouveau joueur).
    // Remis à zéro à chaque entrée réussie : une seconde coupure longue a droit à son repli
    let joinFallbackSent = false
    const emitJoinFallback = () => {
      if (joinFallbackSent) return
      joinFallbackSent = true
      socket.emit('room:join', {
        roomCode,
        playerId,
        playerName: pickPlayerName(myNameRef.current, getSavedUsername()),
        playerAvatar: getLocalPlayerAvatar(),
        sessionToken: getSessionToken(roomCode),
        deviceSecret: getDeviceSecret(),
      })
    }

    const handleError = ({ code, message }: { code: string; message: string }) => {
      // Si le joueur n'est pas trouvé dans la room, essayer de rejoindre avec room:join
      if (code === 'PLAYER_NOT_FOUND' && roomCode) {
        emitJoinFallback()
        return
      }

      // Pour les erreurs critiques, afficher un message à l'utilisateur
      if (code !== 'GAME_ALREADY_STARTED') {
        console.error('[Game] Erreur serveur:', { code, message })

        // Erreurs critiques qui nécessitent un message utilisateur
        const criticalErrors = ['ROOM_NOT_FOUND', 'ROOM_FULL', 'INVALID_SESSION']
        // « Rejouer » ou « Changer les thèmes » refusé : l'écran de fin reste, avec la raison
        const restartErrors = [
          'TEAMS_UNBALANCED',
          'NO_QUESTIONS',
          'BANK_UNAVAILABLE',
          'UNAUTHORIZED',
        ]
        if (restartPendingRef.current && restartErrors.includes(code)) {
          restartPendingRef.current = false
          toast.error(message || 'Impossible de relancer la partie')
          return
        }
        if (code === 'LATE_JOIN_CLOSED' || code === 'ROOM_FULL') {
          clearTimerInterval()
          setFatalError(message || 'Ce salon n’accepte plus de nouveaux joueurs.')
          return
        }
        if (code === 'ROOM_NOT_FOUND' || code === 'INVALID_SESSION') {
          // Plus rien n'arrivera pour ce salon (serveur redémarré, salon fermé) :
          // écran explicite avec retour à l'accueil plutôt qu'une attente infinie
          clearTimerInterval()
          setFatalError(
            code === 'ROOM_NOT_FOUND'
              ? 'Ce salon n’existe plus : il a été fermé ou le serveur a redémarré.'
              : 'Impossible de reprendre ta place dans ce salon.'
          )
          return
        }
        if (criticalErrors.includes(code)) {
          toast.error(message || 'Une erreur est survenue')
        }
      }
    }

    // Compte à rebours de la révélation : le serveur seul en donne la durée et le reste
    const startRevealTimer = (remainingMs: number, totalMs: number) => {
      clearTimerInterval()
      const startedAt = Date.now() - (totalMs - remainingMs)
      phaseStartTimeRef.current = startedAt
      revealStartTimeRef.current = startedAt
      gameDurationMsRef.current = totalMs
      setRevealSeconds(totalMs / 1000)
      setTimeRemaining(remainingMs / 1000)
      setIsRevealPhase(true)

      const tick = () => {
        if (gameEndedRef.current || pausedRef.current) return
        if (gameDurationMsRef.current === null || phaseStartTimeRef.current === null) return
        const elapsed = Math.max(0, Date.now() - phaseStartTimeRef.current)
        setTimeRemaining(Math.max(0, (gameDurationMsRef.current - elapsed) / 1000))
      }
      timerTickRef.current = tick
      timerIntervalRef.current = window.setInterval(tick, 100)
    }

    // Écouter tous les événements
    const handleGameSync = ({
      durationMs,
      questionIndex,
      timeRemainingMs,
      phase: serverPhase,
      revealRemainingMs,
      revealDurationMs,
    }: {
      startedAt: number
      durationMs: number
      timeRemainingMs: number
      serverTime: number
      questionIndex: number
      phase?: 'guess' | 'reveal'
      revealRemainingMs?: number
      revealDurationMs?: number
    }) => {
      // Le reste reçu tient déjà compte de la pause : ne pas y rajouter sa durée
      if (pausedAtRef.current !== null) pausedAtRef.current = Date.now()

      // Révélation en cours (retour d'une pause, rechargement) : le chrono de la devinette
      // peut avoir encore du temps, si elle a été passée
      if (serverPhase === 'reveal' && revealRemainingMs !== undefined) {
        clearGoFallback()
        setWaitingForGo(false)
        setGameStep('playing')
        setQuestionIndex(questionIndex)
        markQuestionValidated(questionIndex)
        startRevealTimer(revealRemainingMs, revealDurationMs ?? DEFAULT_REVEAL_MS)
        return
      }

      // Synchronisation d'un joueur qui (re)joint une question en cours. Le temps restant
      // du serveur fixe l'échéance locale (marge : mieux vaut figer le champ un peu avant
      // la validation serveur qu'après, pour que la dernière saisie soit bien prise).
      const now = Date.now()
      const deadline = now + Math.max(0, timeRemainingMs - SYNC_DEADLINE_MARGIN_MS)
      syncedDeadlineRef.current = { questionIndex, deadline }
      setWaitingForGo(false)
      setGameStep('playing')
      setQuestionIndex(questionIndex)

      if (timeRemainingMs <= 0) {
        // Guess terminé côté serveur : le champ reste figé (reveal), sans chrono à relancer
        setIsRevealPhase(true)
        if (phaseRef.current === 'reveal' && timerIntervalRef.current === null) {
          setTimeRemaining(0)
        }
        return
      }

      // Retardataire (la salle est partie sans game:go pour lui) ou reprise après une pause
      resendAnswer()

      if (phaseRef.current === 'guess' && phaseStartTimeRef.current !== null) {
        // Chrono déjà lancé (resynchronisation après coupure) : le réaligner sur le serveur
        phaseStartTimeRef.current = deadline - durationMs
        gameDurationMsRef.current = durationMs
        setTimeRemaining((deadline - now) / 1000)
        timerTickRef.current?.()
        return
      }

      // La manche est déjà en route : le chrono part tout de suite, même si l'extrait ne se
      // lance jamais (son automatique refusé, vidéo indisponible)
      gameDurationMsRef.current = durationMs
      // Le serveur recale aussitôt un joueur lent : c'est encore le départ, il s'annonce
      startClock(durationMs - timeRemainingMs < 500)
    }

    socket.on('room:state', handleRoomState)
    socket.on('game:start', handleGameStarted)
    socket.on('game:go', handleGameGo)
    socket.on('game:sync', handleGameSync)
    socket.on('game:next', handleNextQuestion)

    const handleGameReveal = ({
      durationMs,
      questionIndex,
      correctAnswer,
      acceptedAnswers,
      correctFields,
    }: {
      questionIndex?: number
      durationMs?: number
      correctAnswer?: string
      acceptedAnswers?: string[]
      correctFields?: Record<string, string>
    }) => {
      if (typeof correctAnswer === 'string' && questionIndex !== undefined) {
        setRevealedAnswer({ questionIndex, answer: correctAnswer, accepted: acceptedAnswers })
      }
      if (correctFields) mergeRevealFields(questionIndex, { correct: correctFields })
      markQuestionValidated(questionIndex ?? currentQuestionIndexRef.current)

      // À la rapidité, le dernier essai révèle aussitôt : il vient de sonner, on ne le recouvre pas
      const sound = revealSoundRef.current
      revealSoundRef.current = 'reveal'
      if (sound === 'reveal' || sound === 'wrong') soundManager.playIfQuiet(sound)
      else soundManager.play(sound)

      // Réinitialiser les votes skip pour la phase reveal
      setSkipVotes(new Set())

      const totalMs = durationMs ?? DEFAULT_REVEAL_MS
      startRevealTimer(totalMs, totalMs)
    }
    socket.on('game:reveal', handleGameReveal)

    const handleAnswersValidated = ({
      validatedAnswers: validated,
      correctPlayers: correctPlayerIds,
      players,
      playerAnswers: playerAnswersData,
      validatedFields,
      correctFields,
      questionIndex,
      correctAnswer,
      acceptedAnswers,
    }: {
      validatedAnswers: Record<string, boolean>
      correctPlayers: string[]
      players: Player[]
      playerAnswers?: Record<string, string> // Réponses des joueurs
      validatedFields?: Record<string, Record<string, FieldVerdict>> // Juste/faux par champ et par joueur
      correctFields?: Record<string, string> // Champs de la question, révélés avec la réponse
      questionIndex?: number
      correctAnswer?: string // Bonne réponse, envoyée seulement à la fin du guess
      acceptedAnswers?: string[] // Autres noms et sigles acceptés, avec elle
    }) => {
      if (typeof correctAnswer === 'string' && questionIndex !== undefined) {
        setRevealedAnswer({ questionIndex, answer: correctAnswer, accepted: acceptedAnswers })
      }

      if (correctFields || validatedFields) {
        mergeRevealFields(questionIndex ?? currentQuestionIndexRef.current, {
          ...(correctFields ? { correct: correctFields } : {}),
          validated: validatedFields ?? {},
        })
      }

      // Mettre à jour les scores des joueurs
      setGamePlayers(players)

      // Stocker les joueurs corrects pour le surlignage vert
      setCorrectPlayers(new Set(correctPlayerIds))

      // Stocker les réponses validées pour savoir si le joueur actuel a répondu correctement
      const { _validated, ...validatedByPlayer } = validated as Record<string, boolean>
      setValidatedAnswers(validatedByPlayer)
      // Réponses figées dès la validation (game:reveal suit immédiatement)
      markQuestionValidated(questionIndex ?? currentQuestionIndexRef.current)

      // Le verdict du joueur, entendu à la révélation qui suit aussitôt
      const myId = getPlayerId() ?? ''
      revealSoundRef.current = revealSound({
        verdict: validatedByPlayer[myId],
        me: players.find((p) => p.id === myId),
        round: (questionIndex ?? currentQuestionIndexRef.current) + 1,
        judgedLive: isSpeedRef.current,
      })

      // Stocker les réponses des joueurs pour l'affichage
      if (playerAnswersData) {
        setPlayerAnswers(playerAnswersData)
      }
    }
    socket.on('game:answers-validated', handleAnswersValidated)

    const handleSkipVoteUpdated = ({ skipVotes: votes }: { skipVotes: string[] }) => {
      setSkipVotes(new Set(votes))
    }
    socket.on('game:skip-vote-updated', handleSkipVoteUpdated)

    const handleAnswerStored = ({
      playerId: storedPlayerId,
      answered = true,
    }: {
      playerId: string
      answered?: boolean
    }) => {
      // Qui a répondu ; un champ vidé n'est plus une réponse
      setAnsweredPlayers((prev) => {
        if (prev.has(storedPlayerId) === answered) return prev
        const next = new Set(prev)
        if (answered) next.add(storedPlayerId)
        else next.delete(storedPlayerId)
        return next
      })
      // Accusé de réception de notre réponse (le serveur traite nos envois dans l'ordre)
      if (storedPlayerId === playerId) {
        answerSyncRef.current.acked += 1
        if (answerSyncRef.current.acked >= answerSyncRef.current.sent) {
          setAnswerAckPending(false)
        }
      }
    }
    socket.on('game:answer-stored', handleAnswerStored)

    const handleMyAnswer = (mine: RestoredAnswer) => {
      // Une simple coupure n'a rien effacé : la saisie d'ici est la plus récente
      if (lastAnswerRef.current !== null || Object.keys(lastFieldsRef.current).length > 0) return
      if (mine.text) lastAnswerRef.current = mine.text
      lastFieldsRef.current = mine.fields
      setRestoredAnswer(mine)
    }
    socket.on('game:my-answer', handleMyAnswer)

    const handleRejoined = () => {
      joinFallbackSent = false
      // Un « Rejouer » parti pendant la coupure a pu se perdre : le bouton refonctionne
      restartPendingRef.current = false
      resendReadyIfLoaded()
      resendAnswer()
    }
    socket.on('room:rejoined', handleRejoined)

    socket.on('game:end', handleGameEnded)

    socket.on('error', handleError)

    // S'assurer que le socket est dans la room
    // Attendre d'abord que room:joined ou room:rejoined soit reçu avant de continuer
    let hasJoinedRoom = false

    // Jeton de session délivré si le fallback room:join crée le joueur
    const handleSessionToken = ({ sessionToken }: { sessionToken?: string } = {}) => {
      joinFallbackSent = false
      setSessionToken(roomCode, sessionToken)
    }
    socket.on('room:joined', handleSessionToken)

    const join: { timeout?: ReturnType<typeof setTimeout> } = {}
    const handleRoomJoinedOrRejoined = () => {
      clearTimeout(join.timeout)
      if (!hasJoinedRoom) {
        hasJoinedRoom = true
        // Demander l'état actuel du jeu une fois qu'on est sûr d'être dans la room
        socket.emit('game:get-state', { roomCode })
      }
    }

    socket.once('room:joined', handleRoomJoinedOrRejoined)
    socket.once('room:rejoined', handleRoomJoinedOrRejoined)

    // Essayer de rejoindre la room
    socket.emit('room:rejoin', {
      roomCode,
      playerId,
      sessionToken: getSessionToken(roomCode),
      deviceSecret: getDeviceSecret(),
    })

    // Timeout de sécurité : si on ne reçoit pas room:joined/rejoined après 2 secondes,
    // essayer room:join (peut-être que le joueur n'a jamais rejoint)
    join.timeout = setTimeout(() => {
      if (!hasJoinedRoom) emitJoinFallback()
    }, 2000)

    return () => {
      socket.off('room:state', handleRoomState)
      socket.off('room:joined', handleSessionToken)
      socket.off('game:start', handleGameStarted)
      socket.off('game:go', handleGameGo)
      socket.off('game:sync', handleGameSync)
      socket.off('game:my-answer', handleMyAnswer)
      socket.off('game:next', handleNextQuestion)
      socket.off('game:reveal', handleGameReveal)
      socket.off('game:answers-validated', handleAnswersValidated)
      socket.off('game:skip-vote-updated', handleSkipVoteUpdated)
      socket.off('game:answer-stored', handleAnswerStored)
      socket.off('room:rejoined', handleRejoined)
      socket.off('game:end', handleGameEnded)
      socket.off('error', handleError)
      socket.off('room:joined', handleRoomJoinedOrRejoined)
      socket.off('room:rejoined', handleRoomJoinedOrRejoined)
      clearTimeout(join.timeout)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      clearGoFallback()
      clearTimerInterval()
    }
  }, [roomCode])

  // Onglet en arrière-plan : les intervalles sont ralentis (jusqu'à 1/min). Le chrono est
  // calculé depuis Date.now() (pas de dérive), mais l'affichage attendrait le tick
  // suivant : on recalcule dès le retour au premier plan.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') timerTickRef.current?.()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // Le host est maintenant déterminé depuis room:state

  useEffect(() => {
    return () => {
      if (readyTimeoutRef.current !== null) clearTimeout(readyTimeoutRef.current)
      clearGoFallback()
    }
  }, [])

  // Contenu du champ transmis par QuestionCard (envoi automatique) : il remplace la réponse
  // précédente du joueur (une seule réponse par question).
  const handleAnswer = (answer: string, _timeRemaining: number, _playerId?: string) => {
    if (showScore) return
    if (isTransitioningRef.current) return

    const trimmed = answer.trim()
    lastAnswerRef.current = trimmed
    answeredQuestionRef.current = currentQuestionKey()
    answerSyncRef.current.sent += 1
    setAnswerAckPending(true)
    submitAnswer(roomCode ?? null, currentQuestionIndexRef.current, currentExtract(), trimmed)
  }

  // Champ à deviner en plus du titre (artiste…) : même envoi automatique et mêmes accusés
  const handleFieldAnswer = (key: string, value: string) => {
    if (showScore) return
    if (isTransitioningRef.current) return

    const trimmed = value.trim()
    lastFieldsRef.current = { ...lastFieldsRef.current, [key]: trimmed }
    answeredQuestionRef.current = currentQuestionKey()
    answerSyncRef.current.sent += 1
    setAnswerAckPending(true)
    submitFields(roomCode ?? null, currentQuestionIndexRef.current, currentExtract(), {
      [key]: trimmed,
    })
  }

  const handleSkipVote = useCallback(() => {
    const now = Date.now()

    if (now - lastSkipVoteTimeRef.current < 500) return
    if (gameEndedRef.current) return
    if (!mediaReadyRef.current || waitingForGo) return

    const playerId = getPlayerId() ?? ''
    if (skipVotes.has(playerId)) return

    // Mettre à jour le timestamp du dernier clic
    lastSkipVoteTimeRef.current = now

    // Vote : le serveur passe la question (ou le reveal) quand assez de joueurs ont voté
    if (roomCode) {
      const socket = getSocket()
      if (socket) {
        const questionIndex = currentQuestionIndexRef.current
        socket.emit('game:skip-vote', {
          roomCode,
          questionIndex,
          phase: validatedQuestionIndexRef.current === questionIndex ? 'reveal' : 'guess',
        })
      }
    }
  }, [roomCode, waitingForGo, skipVotes])

  const handleScoreSoundPlayed = useCallback(() => {
    successSoundPlayedRef.current = true
  }, [])

  // « Rejouer » : l'écran de fin reste jusqu'au game:start du serveur (qui remet tout à zéro,
  // voir handleGameStarted) ; un refus (équipes, banque) s'affiche sans bloquer la salle
  const handleRestart = () => {
    const socket = getSocket()
    if (!roomCode || !socket || restartPendingRef.current) return
    restartPendingRef.current = true
    socket.emit('game:restart', { roomCode })
  }

  const getCurrentTimeLimit = (): number => {
    if (gameQuestions.length > 0 && gameQuestions[0].timeLimit) {
      return gameQuestions[0].timeLimit
    }
    return TIMING.DEFAULT_TIME_LIMIT
  }

  // Toujours une sortie possible depuis les écrans d'attente en ligne
  const leaveAndExit = () => {
    leaveRoom()
    onEndGame()
  }

  if (fatalError) {
    return <LoadingScreen message={fatalError} showSpinner={false} onBack={leaveAndExit} />
  }

  if (!gameStarted) {
    return (
      <LoadingScreen
        message="En attente du démarrage..."
        subMessage="L'hôte va démarrer la partie."
        showSpinner={true}
        onBack={leaveAndExit}
      />
    )
  }

  // Si la partie a démarré mais pas encore de questions, attendre
  if (gameQuestions.length === 0) {
    return (
      <LoadingScreen
        message="Chargement de la partie..."
        subMessage="Récupération des questions depuis le serveur."
        showSpinner={true}
        onBack={leaveAndExit}
      />
    )
  }

  if (currentQuestionIndex < 0 || currentQuestionIndex >= gameQuestions.length) {
    return (
      <LoadingScreen
        message="Erreur : Index de question invalide."
        showSpinner={false}
        onBack={onEndGame}
      />
    )
  }

  const currentQuestion = gameQuestions[currentQuestionIndex]

  if (!currentQuestion) {
    return (
      <LoadingScreen
        message="Erreur : Question introuvable."
        showSpinner={false}
        onBack={onEndGame}
      />
    )
  }

  // Seul et salon fermé aux arrivées (le solo) : ni invitation ni chat
  const alone = !control.lateJoin && gamePlayers.length === 1
  const inviteLink = roomCode && !alone ? inviteLinkOf(roomCode) : null

  const myId = getPlayerId() ?? ''
  // L'hôte qui anime ne marque pas : ni score, ni résultat
  const displayScore = control.isAnimator
    ? undefined
    : (gamePlayers.find((p) => p.id === myId)?.score ?? 0)
  const survival = isSurvival(gamePlayers)
  const lives = gamePlayers.find((p) => p.id === myId)?.lives ?? undefined
  // « Survie » : personne ne sait combien d'extraits il reste
  const totalQuestions = survival ? undefined : gameQuestions.length
  // « Le dernier choisit » : on parle déjà du prochain extrait
  const themePick = showScore ? null : control.themePick
  const shownIndex = currentQuestionIndex + (themePick ? 1 : 0)
  const picker = gamePlayers.find((p) => p.id === themePick?.playerId)
  const currentReveal =
    revealedAnswer?.questionIndex === currentQuestionIndex ? revealedAnswer : undefined
  const currentRevealedAnswer = currentReveal?.answer
  // Résultat du joueur pour les annonces (n'existe qu'au reveal)
  const myValidation = validatedAnswers[myId]
  const answered =
    lastAnswerRef.current || playerAnswers[myId] || (speed.isSpeed && myValidation === false)
  const playerResult: PlayerResult =
    myValidation === true ? 'correct' : answered ? 'incorrect' : 'none'
  const myRank = showScore
    ? rankPlayers(gamePlayers.filter((p) => !p.isAnimator)).find((r) => r.player.id === myId)?.rank
    : undefined
  // La pause recouvre l'écran : ce qui est dessous sort du clavier et des lecteurs d'écran
  const behindPause = !!control.pause && !showScore

  // Pas de chat seul, ni en jeu pour l'animateur, pour qui choisit le thème, et devant une télé
  // (le téléphone n'est qu'une manette) ; à la fin, pour tous
  const hasChat =
    !alone &&
    (showScore || (!control.isAnimator && !control.screenConnected && themePick?.playerId !== myId))
  const lastMessage = live.messages.at(-1)
  const chatToggle = {
    open: chatOpen,
    unread: chatOpen
      ? 0
      : live.messages.filter((m) => m.seq > chatSeen && m.playerId !== myId).length,
    onToggle: () => toggleChat(!chatOpen),
    controls: 'game-chat',
    last: lastMessage && {
      author: nameOfPlayer(lastMessage.playerId),
      text: lastMessage.text,
    },
  }
  // La colonne ouverte se replie par son propre bouton
  const chatFolded = hasChat && !(chatDocked && chatOpen)
  const chatButton = chatFolded && <ChatButton {...chatToggle} />

  return (
    <MotionConfig reducedMotion={animations ? 'user' : 'always'}>
      <div
        className={gameStyles.gameScreen}
        data-testid="game-screen"
        data-ui-silent={showScore ? undefined : ''}
      >
        <h1 className={gameStyles.visuallyHidden}>
          {showScore
            ? 'Partie terminée'
            : `Extrait ${shownIndex + 1}${totalQuestions === undefined ? '' : ` sur ${totalQuestions}`}`}
        </h1>
        <GameAnnouncer
          questionKey={`${gameInstanceKeyRef.current}-${currentQuestionIndex}`}
          questionNumber={currentQuestionIndex + 1}
          totalQuestions={totalQuestions}
          lives={lives}
          isReveal={isRevealPhase}
          timeRemaining={timeRemaining}
          correctAnswer={currentRevealedAnswer}
          result={myValidation === undefined ? 'none' : playerResult}
          score={displayScore}
          rank={myRank}
          isGameEnded={showScore}
        />
        {!showScore && <ConnectionBanner />}
        {/* À la fin, l'écran a ses propres boutons */}
        {!showScore && (
          <GameTopBar
            roomCode={roomCode ?? ''}
            inviteLink={inviteLink}
            onQuit={() => setShowQuitConfirm(true)}
            onPause={
              isHost && !control.isAnimator && !control.pause && !showScore
                ? control.pauseGame
                : undefined
            }
          />
        )}

        {/* Main: Zone media/waveform centrée */}
        <div className={gameStyles.gameMain} data-testid="game-main" inert={behindPause}>
          <div className={gameStyles.gameInterfaceBody} id="game-interface-body">
            {showScore ? (
              <EndScreen
                chat={chatButton}
                chatStrip={chatFolded && <ChatButton {...chatToggle} strip />}
                pointsMode={speed.isSpeed || speed.rules.artists}
                roomCode={roomCode ?? null}
                end={endOfGame}
                defaultTimeLimit={getCurrentTimeLimit()}
                totalQuestions={endOfGame.recap?.totalQuestions ?? gameQuestions.length}
                players={gamePlayers.filter((p) => !p.isAnimator)}
                teamStandings={teamRanking}
                isHost={isHost}
                shouldPlaySound={!successSoundPlayedRef.current}
                onRestart={handleRestart}
                onChangeThemes={onBackToLobby}
                onQuit={() => setShowQuitConfirm(true)}
                onSoundPlayed={handleScoreSoundPlayed}
                flagged={flagged}
                onFlag={flag}
              />
            ) : themePick?.playerId === myId ? (
              <ThemePickChoice
                pick={themePick}
                player={picker}
                paused={control.pause !== null}
                onPick={control.pickTheme}
              />
            ) : control.isAnimator ? (
              <AnimatorPanel
                questionIndex={currentQuestionIndex}
                totalQuestions={totalQuestions}
                choosing={themePick ? (picker?.name ?? 'Le dernier') : undefined}
                timeRemaining={timeRemaining}
                isRevealPhase={isRevealPhase}
                waitingForGo={waitingForGo}
                answer={control.animatorAnswer}
                revealedAnswer={currentRevealedAnswer}
                players={gamePlayers.filter((p) => !p.isAnimator)}
                foundIds={speed.isSpeed ? speed.foundPlayerIds : [...correctPlayers]}
                answeredIds={speed.isSpeed ? undefined : [...answeredPlayers]}
                validated={currentRevealedAnswer !== undefined}
                paused={control.pause !== null}
                onPause={control.pauseGame}
                onResume={control.resumeGame}
                onReveal={control.revealNow}
                onNext={() => control.nextQuestion(currentQuestionIndexRef.current)}
                onReady={handleMediaReady}
                onStart={handleMediaStart}
              />
            ) : (
              <RoundScreen
                roomCode={roomCode ?? null}
                question={currentQuestion}
                mediaOnScreen={control.screenConnected}
                paused={control.pause !== null}
                speed={speed}
                live={live}
                chat={chatButton}
                revealDurationSeconds={revealSeconds}
                instanceKey={gameInstanceKeyRef.current}
                currentQuestionIndex={currentQuestionIndex}
                onMediaError={() => reportMediaError(roomCode ?? null, currentQuestionIndex)}
                onFlag={flag && ((fault, value) => flag(currentQuestionIndex, fault, value))}
                totalQuestions={totalQuestions}
                themePick={themePick}
                players={gamePlayers}
                teamStandings={teamRanking}
                timeRemaining={timeRemaining}
                isRevealPhase={isRevealPhase}
                skipVotes={skipVotes}
                answeredPlayers={answeredPlayers}
                playerAnswers={playerAnswers}
                restoredAnswer={
                  restoredAnswer?.questionIndex === currentQuestionIndex ? restoredAnswer : null
                }
                validatedAnswers={validatedAnswers}
                answerSuggestions={answerSuggestions}
                artistSuggestions={artistSuggestions}
                revealedAnswer={currentRevealedAnswer}
                acceptedAnswers={currentReveal?.accepted}
                waitingForGo={waitingForGo}
                gameStep={gameStep}
                muted={mediaMuted}
                isGameEnded={gameEndedRef.current}
                isMediaReady={mediaReadyRef.current && !waitingForGo}
                revealStartTime={revealStartTimeRef.current || undefined}
                answerAckPending={answerAckPending}
                readyPlayerIds={
                  readyPlayers?.questionIndex === currentQuestionIndex
                    ? readyPlayers.playerIds
                    : undefined
                }
                selfId={getPlayerId()}
                onAnswer={handleAnswer}
                onFieldAnswer={handleFieldAnswer}
                fieldsReveal={
                  revealFields?.questionIndex === currentQuestionIndex
                    ? {
                        correct: revealFields.correct,
                        validated: revealFields.validated?.[myId],
                      }
                    : undefined
                }
                onSkipVote={handleSkipVote}
                onMediaReady={handleMediaReady}
                onMediaStart={handleMediaStart}
              />
            )}
            {chatFolded && !showScore && <ChatButton {...chatToggle} strip />}
            {hasChat && chatOpen && (
              <GameChat
                live={live}
                nameOf={nameOfPlayer}
                selfId={myId}
                docked={chatDocked}
                writable={showScore || isRevealPhase || waitingForGo}
                news={
                  !showScore && isRevealPhase && live.news?.questionIndex === currentQuestionIndex
                    ? live.news.text
                    : null
                }
                onClose={() => toggleChat(false)}
              />
            )}
          </div>
        </div>

        {control.pause && !showScore && (
          <PauseOverlay
            pause={control.pause}
            screenConnected={control.screenConnected}
            isHost={isHost}
            onResume={control.resumeGame}
            onContinueWithoutScreen={control.continueWithoutScreen}
          />
        )}

        {gameStarted && !showScore && <LeaveGuard />}
        {/* Sortie confirmée : room:leave puis retour à l'accueil (barre du salon et écran de fin) */}
        <QuitGameDialog
          isOpen={showQuitConfirm}
          isHost={isHost}
          alone={gamePlayers.length === 1}
          isGameEnded={showScore}
          onLeaveRoom={leaveRoom}
          onEndGame={onEndGame}
          onCancel={() => setShowQuitConfirm(false)}
        />
      </div>
    </MotionConfig>
  )
}
