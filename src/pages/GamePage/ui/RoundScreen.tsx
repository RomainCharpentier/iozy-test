import gameStyles from '@/pages/GamePage/Game.module.scss'
import { Check } from 'lucide-react'
import QuestionCard, {
  type FieldsReveal,
  type RestoredAnswer,
} from '@/pages/GamePage/question/QuestionCard'
import Seats from '@/pages/GamePage/ui/Seats'
import TeamStandings from '@/pages/GamePage/ui/TeamStandings'
import ChatPanel from '@/pages/GamePage/ui/ChatPanel'
import { ThemePickWait } from '@/pages/GamePage/ui/ThemePick'
import type { ThemePick } from '@/pages/GamePage/useRoomControl'
import type { LiveFeel } from '@/pages/GamePage/useLiveFeel'
import type { Question } from '@/types'
import type { Player } from '@/lib/game/types'
import type { SpeedRound } from '@/pages/GamePage/useSpeedRound'
import type { TeamStanding } from '@/lib/game/teams'

interface RoundScreenProps {
  /** Le salon : la carte d'un joueur du classement se lit avec */
  roomCode?: string | null
  question: Question
  instanceKey: number
  currentQuestionIndex: number
  totalQuestions?: number
  players: Player[]
  timeRemaining: number
  isRevealPhase: boolean
  skipVotes: Set<string>
  answeredPlayers: Set<string>
  playerAnswers: Record<string, string>
  validatedAnswers: Record<string, boolean>
  answerSuggestions: string[]
  revealedAnswer?: string
  acceptedAnswers?: string[]
  waitingForGo: boolean
  gameStep: string
  muted: boolean
  isGameEnded: boolean
  isMediaReady: boolean
  revealStartTime: number | undefined
  answerAckPending: boolean
  readyPlayerIds?: string[]
  restoredAnswer?: RestoredAnswer | null
  selfId?: string
  onAnswer: (answer: string, timeRemaining: number, playerId?: string) => void
  onFieldAnswer?: (key: string, value: string) => void
  fieldsReveal?: FieldsReveal
  onSkipVote: () => void
  onMediaReady?: () => void
  onMediaStart?: () => void
  onMediaError?: () => void
  speed?: SpeedRound
  /** Petit chat et séries */
  live?: LiveFeel
  /** Nom affiché d'un joueur dans le chat (« Toi » pour soi) */
  nameOf?: (playerId: string) => string
  revealDurationSeconds?: number
  /** Écran de salon relié : manette, sans lecteur (N-03) */
  mediaOnScreen?: boolean
  /** Partie en pause (F-05) : l'extrait s'arrête */
  paused?: boolean
  /** Équipes (N-04) : leurs scores au-dessus des places */
  teamStandings?: TeamStanding[]
  /** « Le dernier choisit » : un autre joueur choisit le thème du prochain extrait */
  themePick?: ThemePick | null
  /** Le chat, ouvert par sa pastille de la barre du haut */
  chatOpen?: boolean
  onCloseChat?: () => void
}

export default function RoundScreen({
  roomCode = null,
  question,
  instanceKey,
  currentQuestionIndex,
  totalQuestions,
  players,
  timeRemaining,
  isRevealPhase,
  skipVotes,
  answeredPlayers,
  playerAnswers,
  validatedAnswers,
  answerSuggestions,
  revealedAnswer,
  acceptedAnswers,
  waitingForGo,
  gameStep,
  muted,
  isGameEnded,
  isMediaReady,
  revealStartTime,
  answerAckPending,
  readyPlayerIds,
  restoredAnswer,
  selfId,
  teamStandings,
  onAnswer,
  onFieldAnswer,
  fieldsReveal,
  onSkipVote,
  onMediaReady,
  onMediaStart,
  onMediaError,
  speed,
  live,
  nameOf,
  revealDurationSeconds,
  mediaOnScreen = false,
  paused = false,
  themePick,
  chatOpen = false,
  onCloseChat,
}: RoundScreenProps) {
  // Pendant le choix, l'extrait passé est rangé : les places reviennent au calme
  const shownReveal = isRevealPhase && !themePick
  const answered = themePick ? new Set<string>() : answeredPlayers
  const found = speed?.isSpeed && !themePick ? speed.foundPlayerIds : []
  const doneIds = speed?.isSpeed ? found : [...answered]
  // Un absent ne compte que s'il avait déjà répondu, un joueur parti jamais
  const counted = players.filter(
    (p) => !p.isAnimator && (p.connected !== false || doneIds.includes(p.id))
  )
  const doneCount = counted.filter((p) => doneIds.includes(p.id)).length
  return (
    <>
      <QuestionCard
        key={`game-${instanceKey}-q-${currentQuestionIndex}`}
        question={question}
        onAnswer={onAnswer}
        onFieldAnswer={onFieldAnswer}
        fieldsReveal={fieldsReveal}
        onSkipVote={onSkipVote}
        players={players}
        onMediaReady={onMediaReady}
        onMediaStart={onMediaStart}
        onMediaError={onMediaError}
        mediaOnScreen={mediaOnScreen}
        shouldPause={paused}
        waitingForGo={waitingForGo}
        gameStep={gameStep}
        externalTimeRemaining={timeRemaining}
        externalIsRevealPhase={isRevealPhase}
        skipVotes={skipVotes}
        startTime={revealStartTime}
        isGameEnded={isGameEnded}
        isMediaReady={isMediaReady && !themePick}
        interlude={
          themePick && (
            <ThemePickWait
              pick={themePick}
              player={players.find((p) => p.id === themePick.playerId)}
              paused={paused}
            />
          )
        }
        answerSuggestions={answerSuggestions}
        revealedAnswer={revealedAnswer}
        acceptedAnswers={acceptedAnswers}
        validatedAnswers={validatedAnswers}
        myRevealedAnswer={selfId ? playerAnswers[selfId] : undefined}
        muted={muted}
        answerAckPending={answerAckPending}
        restoredAnswer={restoredAnswer}
        questionNumber={currentQuestionIndex + 1}
        totalQuestions={totalQuestions}
        readyPlayerIds={readyPlayerIds}
        selfId={selfId}
        speed={speed}
        revealDurationSeconds={revealDurationSeconds}
        overlay={
          !shownReveal &&
          !themePick &&
          !waitingForGo &&
          counted.length > 1 && (
            <span className={gameStyles.doneCount} aria-hidden="true">
              <Check size={14} strokeWidth={3} />
              {doneCount} / {counted.length}
            </span>
          )
        }
      />

      {teamStandings && teamStandings.length > 0 && (
        <TeamStandings
          standings={teamStandings}
          selfTeam={players.find((p) => p.id === selfId)?.team ?? null}
        />
      )}
      <Seats
        roomCode={roomCode}
        players={players}
        selfId={selfId}
        questionIndex={currentQuestionIndex}
        // Le chrono finit ici un instant avant le verdict du serveur : pas de moue d'ici là
        isRevealPhase={shownReveal && revealedAnswer !== undefined}
        foundPlayerIds={found}
        answeredPlayers={answered}
        playerAnswers={playerAnswers}
        validatedAnswers={validatedAnswers}
        roundPoints={speed?.roundPoints?.points}
        foundAt={speed?.roundPoints?.foundAt}
        bubbles={live?.bubbles}
        skipVotes={themePick ? undefined : skipVotes}
        choosingId={themePick?.playerId}
        selfMissKey={speed?.lastGuess && !speed.lastGuess.correct ? speed.lastGuess.seq : 0}
      />

      {live && nameOf && chatOpen && (
        <div
          className={gameStyles.chatDrawer}
          id="game-chat"
          onKeyDown={(event) => event.key === 'Escape' && onCloseChat?.()}
        >
          <ChatPanel
            drawer
            messages={live.messages}
            nameOf={nameOf}
            selfId={selfId}
            onSend={live.send}
            open={isRevealPhase || waitingForGo}
            coolingDown={live.coolingDown}
            news={
              isRevealPhase && live.news?.questionIndex === currentQuestionIndex
                ? live.news.text
                : null
            }
          />
        </div>
      )}
    </>
  )
}
