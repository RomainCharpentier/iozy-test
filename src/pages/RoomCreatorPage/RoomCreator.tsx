import type { RoomPreset } from '@/lib/game/GameContext'
import styles from '@/pages/RoomCreatorPage/RoomCreator.module.scss'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import { toast } from 'sonner'
import type { Category } from '@/types'
import type { Player } from '@/lib/game/types'
import { DEFAULT_RULES, readRules, type GameRules } from '@/lib/game/rules'
import { getSocket } from '@/utils/socket'
import { soundManager } from '@/utils/sounds'
import { useRoomSocketCreate } from '@/hooks/useRoomSocket'
import { TIMING, QUESTION_COUNT } from '@/services/gameService'
import { countAvailable } from '@/services/bankService'
import RoomConnectingState from '@/pages/RoomCreatorPage/ui/RoomConnectingState'
import RoomPlayersPanel from '@/pages/RoomCreatorPage/ui/RoomPlayersPanel'
import RoomConfigPanel from '@/pages/RoomCreatorPage/ui/RoomConfigPanel'
import ScreenPairPanel from '@/pages/RoomCreatorPage/ui/ScreenPairPanel'
import SaveGameType from '@/pages/RoomCreatorPage/ui/SaveGameType'
import { usePrefs } from '@/lib/account/usePrefs'
import type { GameDifficulty } from '@/services/eveningService'
import { teamsReady } from '@/lib/game/teams'
import RoomInvitePanel from '@/pages/RoomCreatorPage/ui/RoomInvitePanel'
import LobbyChat from '@/components/common/LobbyChat'
import Stage, { StageCast } from '@/components/common/Stage'
import { sceneRowStyles as row } from '@/components/common/SceneRow'
import { Check, Copy } from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { settingsService } from '@/services/settingsService'

interface RoomCreatorProps {
  categories: Category[]
  playerName: string
  /** Nombre d'extraits proposé au départ (le format) ; sinon QUESTION_COUNT.DEFAULT. */
  initialQuestionCount?: number
  /** Chrono proposé au départ (le format), en secondes */
  initialTimeLimit?: number
  /** Réglages de départ choisis sur l'accueil (équipes, animateur, télé) */
  preset?: RoomPreset
  /** Rechargement : se raccrocher à ce salon au lieu d'en créer un */
  existingRoomCode?: string | null
  /** Le salon a son code (créé ou raccroché) : la page en fait son adresse */
  onRoomReady?: (roomCode: string) => void
  /** La partie a démarré (ou était déjà en cours au rechargement) */
  onRoomCreated: (roomCode: string) => void
  /** Thèmes cochés dans le salon : l'hôte peut encore les changer avant de lancer. */
  onCategoriesChange?: (categories: Category[]) => void
  onBack: () => void
  /** Place pour « Ouvrir l'écran de salon » (phase 6), dans la colonne « Inviter » */
  inviteExtra?: (roomCode: string) => ReactNode
}

/**
 * Le salon de l'hôte (UX-02), en trois colonnes dans l'ordre du temps : inviter
 * (code, QR, lien), les joueurs (son, retrait), la partie (réglages, « Lancer »).
 */
export default function RoomCreator({
  categories,
  playerName: initialPlayerName,
  initialQuestionCount,
  initialTimeLimit,
  preset,
  existingRoomCode = null,
  onRoomReady,
  onRoomCreated,
  onCategoriesChange,
  onBack,
  inviteExtra,
}: RoomCreatorProps) {
  // Les thèmes de la partie : ceux de départ (partie rapide = toute la banque), puis ceux
  // que l'hôte coche dans le salon. Ils partent au serveur avec game:start.
  const [selectedCategories, setSelectedCategories] = useState<Category[]>(categories)
  // Ceux de room:create restent figés : les passer au hook relancerait son effet à chaque clic.
  const [initialCategories] = useState<Category[]>(categories)
  const handleCategoriesChange = (next: Category[]) => {
    setSelectedCategories(next)
    onCategoriesChange?.(next)
  }
  const [copied, setCopied] = useState(false)
  const [showLink, setShowLink] = useState(false)
  const [playerName, setPlayerName] = useState<string>(
    () => initialPlayerName || settingsService.getSetting('username') || ''
  )
  // Le nom envoyé à room:create reste figé : le changer recréerait le salon
  const [creationName] = useState(() => playerName || 'Hôte')
  const [timeLimit, setTimeLimit] = useState<number>(initialTimeLimit ?? TIMING.DEFAULT_TIME_LIMIT)
  const [creationTimeLimit] = useState(timeLimit)
  // Règles de la partie (phase 2) : rapidité par défaut, classique en option
  const [rules, setRules] = useState<GameRules>(() =>
    preset?.rules ? readRules(preset.rules, DEFAULT_RULES) : DEFAULT_RULES
  )
  // L'hôte joue (défaut) ou anime (DR-10)
  const [hostPlays, setHostPlays] = useState(preset?.hostPlays ?? true)
  // Niveau de la partie (D-02)
  const [difficulty, setDifficulty] = useState<GameDifficulty>(preset?.difficulty ?? 'mixed')
  // Équipes (N-04) : 0 = chacun pour soi
  const [teams, setTeams] = useState(preset?.teams ?? 0)
  // Salon public (listé sur l'accueil) : privé par défaut
  const [isPublic, setIsPublic] = useState(preset?.isPublic ?? false)
  // Places (l'hôte compris) : null = sans limite ; arrivées en pleine partie
  const [maxPlayers, setMaxPlayers] = useState<number | null>(preset?.maxPlayers ?? null)
  const [lateJoin, setLateJoin] = useState(preset?.lateJoin ?? true)

  const [availableQuestionsCount, setAvailableQuestionsCount] = useState<number>(0)
  // 0 = pas encore réglé : le chargement des questions disponibles pose alors le défaut.
  const [questionCount, setQuestionCount] = useState<number>(0)
  const [isStartingGame, setIsStartingGame] = useState(false)
  const isStartingGameRef = useRef(false)
  const [removing, setRemoving] = useState<Player | null>(null)
  const { saveGameType } = usePrefs()

  // onRoomCreated peut rester inline : le hook le garde dans une ref (pas de re-run d'effet)
  const socketCreate = useRoomSocketCreate({
    categories: initialCategories as string[],
    playerName: creationName,
    timeLimit: creationTimeLimit,
    enabled: true,
    skipLeaveOnUnmountRef: isStartingGameRef,
    existingRoomCode,
    onRoomCreated: (code, room) => {
      if (!existingRoomCode) soundManager.playSuccess()
      const hostPlayer = room.players?.find((p: { isHost?: boolean }) => p.isHost)
      if (hostPlayer) setPlayerName(hostPlayer.name)
      // Rechargement : les réglages gardés par le serveur reviennent dans le salon
      const saved = existingRoomCode ? room.settings : undefined
      if (saved) {
        if (saved.categories?.length) handleCategoriesChange(saved.categories)
        if (saved.questionCount) setQuestionCount(saved.questionCount)
        if (saved.defaultTimeLimit) setTimeLimit(saved.defaultTimeLimit)
        if (saved.rules) setRules(readRules(saved.rules, DEFAULT_RULES))
        if (saved.hostPlays === false) setHostPlays(false)
        if (saved.difficulty) setDifficulty(saved.difficulty)
        if (typeof saved.teams === 'number') setTeams(saved.teams)
        if (saved.isPublic === true) setIsPublic(true)
        if (typeof saved.chosenMaxPlayers === 'number') setMaxPlayers(saved.chosenMaxPlayers)
        if (saved.lateJoin === false) setLateJoin(false)
      }
      onRoomReady?.(code)
    },
    onGameInProgress: (code) => {
      isStartingGameRef.current = true
      onRoomCreated(code)
    },
  })

  const {
    roomCode,
    players,
    shareLink,
    currentPlayerName,
    isConnecting,
    error,
    roomGone,
    leaveRoom,
  } = socketCreate

  // Charger le nombre de questions disponibles lorsque les catégories changent
  useEffect(() => {
    let cancelled = false
    const loadAvailableCount = async () => {
      try {
        // Le résumé public suffit (F-02)
        const availableCount = await countAvailable(selectedCategories)
        if (cancelled) return
        if (isNaN(availableCount) || availableCount < 0) {
          setAvailableQuestionsCount(0)
          setQuestionCount(QUESTION_COUNT.MIN)
          return
        }
        setAvailableQuestionsCount(availableCount)
        if (availableCount === 0) {
          setQuestionCount(0)
          return
        }
        const maxCount = Math.max(QUESTION_COUNT.MIN, Math.min(QUESTION_COUNT.MAX, availableCount))
        const defaultCount = Math.max(
          QUESTION_COUNT.MIN,
          Math.min(initialQuestionCount ?? QUESTION_COUNT.DEFAULT, maxCount)
        )
        setQuestionCount((prev) => {
          const prevValue =
            typeof prev === 'number' && Number.isFinite(prev) && prev >= QUESTION_COUNT.MIN
              ? prev
              : null
          if (prevValue === null) return defaultCount
          return Math.min(prevValue, maxCount)
        })
      } catch (err) {
        console.error('Error loading available questions count:', err)
        if (cancelled) return
        setAvailableQuestionsCount(0)
        setQuestionCount(QUESTION_COUNT.MIN)
      }
    }
    loadAvailableCount()
    return () => {
      cancelled = true
    }
  }, [selectedCategories, initialQuestionCount])

  // Réglages envoyés au serveur à chaque changement : les invités lisent la partie
  // qui les attend (nombre, thèmes, durée, règle) avant le premier extrait (A-06)
  useEffect(() => {
    if (!roomCode) return
    const timeoutId = window.setTimeout(() => {
      getSocket()?.emit('room:settings', {
        roomCode,
        rules,
        categories: selectedCategories,
        defaultTimeLimit: timeLimit,
        hostPlays,
        difficulty,
        teams,
        isPublic,
        maxPlayers,
        lateJoin,
        ...(questionCount > 0 ? { questionCount } : {}),
      })
    }, 150)
    return () => window.clearTimeout(timeoutId)
  }, [
    roomCode,
    rules,
    selectedCategories,
    timeLimit,
    questionCount,
    hostPlays,
    difficulty,
    teams,
    isPublic,
    maxPlayers,
    lateJoin,
  ])

  const handleSetName = () => {
    if (!playerName.trim() || !roomCode) return
    const socket = getSocket()
    if (!socket) return
    socket.emit('update-player-name', { roomCode, playerName: playerName.trim() })
    soundManager.playClick()
  }

  const handleCopyLink = async () => {
    try {
      // Hors contexte sécurisé (http sur le réseau local), navigator.clipboard n'existe pas
      if (!navigator.clipboard?.writeText) {
        throw new Error('Presse-papiers indisponible')
      }
      await navigator.clipboard.writeText(shareLink)
      setCopied(true)
      soundManager.playClick()
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Erreur lors de la copie:', err)
      // Le lien reste accessible : affiché dans le toast et sélectionné dans le champ d'invitation
      toast.error("Copie impossible : sélectionne le lien d'invitation", {
        description: shareLink,
        duration: 15000,
      })
      // Le champ apparaît et prend le focus (autoFocus) ; s'il est déjà là, on l'y remet
      setShowLink(true)
      document.getElementById('room-share-link')?.focus()
    }
  }

  const confirmRemove = () => {
    const target = removing
    setRemoving(null)
    if (!target || !roomCode) return
    getSocket()?.emit('room:kick', { roomCode, playerId: target.id })
  }

  // Le bouton repasse à « Lancer la partie » et le démontage quitte à nouveau le salon
  const resetStarting = () => {
    setIsStartingGame(false)
    isStartingGameRef.current = false
  }

  const handleStartGame = async () => {
    if (isStartingGame) return
    setIsStartingGame(true)
    isStartingGameRef.current = true

    try {
      const socket = getSocket()
      if (!socket) {
        toast.error('Impossible de joindre le jeu. Recharge la page.')
        resetStarting()
        return
      }
      if (!roomCode) {
        toast.error('Le salon n’a pas encore de code. Réessaie dans un instant.')
        resetStarting()
        return
      }
      // Le serveur tire lui-même les extraits dans la banque (F-02) : le salon
      // n'envoie que les thèmes, le nombre et le chrono.
      if (availableQuestionsCount === 0) {
        toast.error('Aucun extrait disponible dans ces thèmes.')
        resetStarting()
        return
      }
      soundManager.playStart()
      if (!socket.connected) {
        toast.error('Impossible de joindre le jeu. Vérifie ta connexion.')
        resetStarting()
        return
      }

      let timeoutId: number | null = null

      const handleGameStarted = () => {
        if (timeoutId) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
        socket.off('game:start', handleGameStarted)
        socket.off('error', handleError)
        setIsStartingGame(false)
        // Ne pas remettre la ref à false ici : au démontage, useRoomSocket ne doit pas
        // appeler leaveRoom(), le salon reste actif pendant la partie.
        onRoomCreated(roomCode)
      }

      const handleError = ({ message }: { code: string; message: string }) => {
        if (timeoutId) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
        socket.off('game:start', handleGameStarted)
        socket.off('error', handleError)
        toast.error(message || 'La partie n’a pas pu démarrer. Réessaie.')
        resetStarting()
      }

      timeoutId = window.setTimeout(() => {
        timeoutId = null
        socket.off('game:start', handleGameStarted)
        socket.off('error', handleError)
        toast.error('Le jeu ne répond pas. Réessaie.')
        resetStarting()
      }, 5000)

      socket.on('game:start', handleGameStarted)
      socket.on('error', handleError)

      socket.emit('game:start', {
        roomCode,
        defaultTimeLimit: timeLimit,
        questionCount: questionCount,
        categories: selectedCategories,
        rules,
        hostPlays,
        difficulty,
      })
    } catch (err) {
      console.error('Erreur au démarrage de la partie :', err)
      toast.error('La partie n’a pas pu démarrer. Réessaie.')
      resetStarting()
    }
  }

  // Solo : la partie part dès que le salon a son code et ses extraits ; en cas d'échec, le salon s'affiche
  const soloStartedRef = useRef(false)
  useEffect(() => {
    if (!preset?.solo || soloStartedRef.current || !roomCode) return
    if (questionCount === 0 || availableQuestionsCount === 0) return
    soloStartedRef.current = true
    // Les réglages partent 150 ms après un changement, trop tard : le salon se démonte au départ
    getSocket()?.emit('room:settings', { roomCode, categories: selectedCategories, lateJoin })
    void handleStartGame()
    // Un seul lancement, au premier état prêt (handleStartGame lit l’état du rendu courant)
  }, [preset?.solo, roomCode, questionCount, availableQuestionsCount])

  if (!roomCode || (preset?.solo && (isStartingGame || !soloStartedRef.current))) {
    return (
      <RoomConnectingState
        isConnecting={isConnecting}
        error={error}
        roomGone={roomGone}
        onBack={onBack}
      />
    )
  }

  const getStartError = (): string | null => {
    if (selectedCategories.length === 0) return 'Choisis au moins un thème'
    if (!currentPlayerName) return 'Tu dois choisir ton nom pour lancer'
    if (players.length === 0) return 'Attends qu’au moins un joueur arrive'
    if (!hostPlays && players.filter((p) => !p.isHost).length === 0)
      return 'Pour animer, il faut au moins un joueur'
    if (!teamsReady(players, teams)) return 'Il faut au moins deux équipes avec des joueurs'
    if (availableQuestionsCount === 0) return 'Aucun extrait disponible'
    return null
  }

  // « Lancer » ne bloque jamais sur le son (UX-02) : une ligne, près des joueurs, dit qui ne
  // l'a pas testé
  const notChecked = players.filter((p) => p.connected !== false && !p.soundChecked)
  const soundNote =
    players.length > 1 && notChecked.length > 0
      ? `${notChecked.map((p) => p.name).join(', ')} n’${notChecked.length > 1 ? 'ont' : 'a'} pas testé le son.`
      : null

  const host = players.find((p: Player) => p.isHost)
  const count = players.length

  return (
    <div className={styles.layout}>
      {/* Le code ne s'écrit qu'une fois, sur la scène (UX-19) */}
      <Stage
        bg={host?.look?.bg}
        figure={<StageCast looks={players} />}
        labelledBy="room-code"
        className={styles.stage}
      >
        <div className={styles.stageTop}>
          <p className={styles.kicker}>
            Ton salon · {count} joueur{count > 1 ? 's' : ''}
          </p>
          <h1
            id="room-code"
            className={styles.code}
            aria-label={`Code du salon : ${roomCode.split('').join(' ')}`}
          >
            {roomCode}
          </h1>
        </div>
        <div className={styles.stageActions}>
          <button type="button" className={row.pill} onClick={handleCopyLink}>
            {copied ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Copy size={16} aria-hidden="true" />
            )}
            {copied ? 'Lien copié' : 'Copier le lien'}
          </button>
        </div>
      </Stage>

      <div className={styles.columns}>
        <RoomPlayersPanel
          players={players}
          playerName={playerName}
          currentPlayerName={currentPlayerName}
          onPlayerNameChange={setPlayerName}
          onSetName={handleSetName}
          roomCode={roomCode}
          onRemovePlayer={setRemoving}
          teams={teams}
          soundNote={soundNote}
        />

        <RoomConfigPanel
          categories={selectedCategories}
          onCategoriesChange={handleCategoriesChange}
          timeLimit={timeLimit}
          questionCount={questionCount >= QUESTION_COUNT.MIN ? questionCount : 0}
          availableQuestionsCount={Math.max(0, availableQuestionsCount || 0)}
          onTimeLimitChange={setTimeLimit}
          onQuestionCountChange={setQuestionCount}
          onStartGame={handleStartGame}
          onBack={() => {
            leaveRoom()
            onBack()
          }}
          canStart={
            selectedCategories.length > 0 &&
            !!currentPlayerName &&
            players.length > 0 &&
            (hostPlays || players.some((p) => !p.isHost)) &&
            teamsReady(players, teams) &&
            availableQuestionsCount > 0
          }
          startError={getStartError()}
          isStarting={isStartingGame}
          rules={rules}
          onRulesChange={setRules}
          hostPlays={hostPlays}
          onHostPlaysChange={setHostPlays}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
          teams={teams}
          onTeamsChange={setTeams}
          isPublic={isPublic}
          onPublicChange={setIsPublic}
          maxPlayers={maxPlayers}
          onMaxPlayersChange={setMaxPlayers}
          lateJoin={lateJoin}
          onLateJoinChange={setLateJoin}
          players={players}
          headerAction={
            <SaveGameType
              disabled={selectedCategories.length === 0}
              onSave={(name) => {
                saveGameType({
                  name,
                  categories: selectedCategories,
                  questionCount: questionCount >= QUESTION_COUNT.MIN ? questionCount : 10,
                  timeLimit,
                  rules,
                  teams,
                  hostPlays,
                  difficulty,
                  isPublic,
                  maxPlayers,
                  lateJoin,
                })
                toast.success(`Enregistrée : ${name}`)
              }}
            />
          }
        />

        <RoomInvitePanel
          roomCode={roomCode}
          shareLink={shareLink}
          showLink={showLink}
          extra={
            <>
              {/* Venu de « Sur la télé » : la télé d'abord, le reste ensuite */}
              {preset?.screen && <ScreenPairPanel roomCode={roomCode} defaultOpen />}
              {inviteExtra?.(roomCode)}
              <LobbyChat roomCode={roomCode} players={players} />
              {!preset?.screen && <ScreenPairPanel roomCode={roomCode} />}
            </>
          }
        />
      </div>

      <ConfirmDialog
        isOpen={removing !== null}
        title="Retirer ce joueur ?"
        message={
          removing
            ? `${removing.name} quitte le salon et ne pourra pas revenir dans cette soirée avec cet appareil.`
            : ''
        }
        confirmText="Retirer"
        cancelText="Garder"
        variant="warning"
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  )
}
