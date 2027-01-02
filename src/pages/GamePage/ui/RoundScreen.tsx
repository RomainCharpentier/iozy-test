import QuestionCard, {
  type FieldsReveal,
  type RestoredAnswer,
} from '@/pages/GamePage/question/QuestionCard'
import type { OnFlag } from '@/pages/GamePage/question/useFlagging'
import RoundBadge from '@/pages/GamePage/ui/RoundBadge'
import Seats from '@/pages/GamePage/ui/Seats'
import ControllerPad from '@/pages/GamePage/ui/ControllerPad'
import TeamStandings from '@/pages/GamePage/ui/TeamStandings'
import { ThemePickWait } from '@/pages/GamePage/ui/ThemePick'
import type { ThemePick } from '@/pages/GamePage/useRoomControl'
import type { LiveFeel } from '@/pages/GamePage/useLiveFeel'
import type { Question } from '@/types'
import type { ReactNode } from 'react'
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
  artistSuggestions: string[]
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
  onFlag?: OnFlag
  speed?: SpeedRound
  /** Petit chat et séries */
  live?: LiveFeel
  /** Le chat replié, au bout de la ligne de réponse */
  chat?: ReactNode
  revealDurationSeconds?: number
  /** Écran de salon relié : manette, sans lecteur (N-03) */
  mediaOnScreen?: boolean
  /** Partie en pause (F-05) : l'extrait s'arrête */
  paused?: boolean
  /** Équipes (N-04) : leurs scores au-dessus des places */
  teamStandings?: TeamStanding[]
  /** « Le dernier choisit » : un autre joueur choisit le thème du prochain extrait */
  themePick?: ThemePick | null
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
  artistSuggestions,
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
  onFlag,
  speed,
  live,
  chat,
  revealDurationSeconds,
  mediaOnScreen = false,
  paused = false,
  themePick,
}: RoundScreenProps) {
  // Pendant le choix, l'extrait passé est rangé : les places reviennent au calme
  const shownReveal = isRevealPhase && !themePick
  const answered = themePick ? new Set<string>() : answeredPlayers
  const self = players.find((p) => p.id === selfId)
  const seatRound = {
    // Le chrono finit ici un instant avant le verdict du serveur : pas de moue d'ici là
    isRevealPhase: shownReveal && revealedAnswer !== undefined,
    foundPlayerIds: speed?.isSpeed && !themePick ? speed.foundPlayerIds : [],
    answeredPlayers: answered,
    playerAnswers,
    validatedAnswers,
    roundPoints: speed?.roundPoints?.points,
    foundAt: speed?.roundPoints?.foundAt,
  }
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
        onFlag={onFlag}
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
        artistSuggestions={artistSuggestions}
        revealedAnswer={revealedAnswer}
        acceptedAnswers={acceptedAnswers}
        validatedAnswers={validatedAnswers}
        myRevealedAnswer={selfId ? playerAnswers[selfId] : undefined}
        muted={muted}
        aside={chat}
        answerAckPending={answerAckPending}
        restoredAnswer={restoredAnswer}
        questionNumber={currentQuestionIndex + 1}
        totalQuestions={totalQuestions}
        readyPlayerIds={readyPlayerIds}
        selfId={selfId}
        speed={speed}
        revealDurationSeconds={revealDurationSeconds}
        overlay={
          <RoundBadge
            // « Le dernier choisit » : on parle déjà du prochain extrait
            number={currentQuestionIndex + (themePick ? 2 : 1)}
            total={totalQuestions}
            timeRemaining={timeRemaining}
            isReveal={isRevealPhase}
            showTimer={mediaOnScreen && !themePick}
          />
        }
      />

      {mediaOnScreen ? (
        self && <ControllerPad roomCode={roomCode} player={self} round={seatRound} />
      ) : (
        <>
          {teamStandings && teamStandings.length > 0 && (
            <TeamStandings standings={teamStandings} selfTeam={self?.team ?? null} />
          )}
          <Seats
            roomCode={roomCode}
            players={players}
            selfId={selfId}
            questionIndex={currentQuestionIndex}
            {...seatRound}
            bubbles={live?.bubbles}
            skipVotes={themePick ? undefined : skipVotes}
            choosingId={themePick?.playerId}
            searching={!waitingForGo && !themePick}
            selfMissKey={speed?.lastGuess && !speed.lastGuess.correct ? speed.lastGuess.seq : 0}
          />
        </>
      )}
    </>
  )
}
