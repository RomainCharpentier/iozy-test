import gameStyles from '@/pages/GamePage/Game.module.scss'
import QuestionCard, { type FieldsReveal } from '@/pages/GamePage/question/QuestionCard'
import PlayersPanel from '@/pages/GamePage/ui/PlayersPanel'
import Troupe from '@/pages/GamePage/ui/Troupe'
import ReactionBar from '@/pages/GamePage/ui/ReactionBar'
import type { LiveFeel } from '@/pages/GamePage/useLiveFeel'
import type { Question } from '@/types'
import type { Player } from '@/lib/game/types'
import type { SpeedRound } from '@/pages/GamePage/useSpeedRound'
import type { TeamStanding } from '@/lib/game/teams'

interface RoundScreenProps {
  question: Question
  instanceKey: number
  currentQuestionIndex: number
  totalQuestions: number
  players: Player[]
  timeRemaining: number
  isRevealPhase: boolean
  skipVotes: Set<string>
  correctPlayers: Set<string>
  answeredPlayers: Set<string>
  playerAnswers: Record<string, string>
  validatedAnswers: Record<string, boolean>
  answerSuggestions: string[]
  revealedAnswer?: string
  waitingForGo: boolean
  gameStep: string
  muted: boolean
  isGameEnded: boolean
  isMediaReady: boolean
  revealStartTime: number | undefined
  answerAckPending: boolean
  readyPlayerIds?: string[]
  selfId?: string
  onAnswer: (answer: string, timeRemaining: number, playerId?: string) => void
  onFieldAnswer?: (key: string, value: string) => void
  fieldsReveal?: FieldsReveal
  onSkipVote: () => void
  onMediaReady?: () => void
  onMediaStart?: () => void
  onMediaError?: () => void
  onRevealVideoStart?: () => void
  speed?: SpeedRound
  /** Réactions en direct et séries */
  live?: LiveFeel
  revealDurationSeconds?: number
  /** Écran de salon relié : manette, sans lecteur (N-03) */
  mediaOnScreen?: boolean
  /** Partie en pause (F-05) : l'extrait s'arrête */
  paused?: boolean
  /** Équipes (N-04) : leur classement au-dessus des joueurs */
  teamStandings?: TeamStanding[]
}

export default function RoundScreen({
  question,
  instanceKey,
  currentQuestionIndex,
  totalQuestions,
  players,
  timeRemaining,
  isRevealPhase,
  skipVotes,
  correctPlayers,
  answeredPlayers,
  playerAnswers,
  validatedAnswers,
  answerSuggestions,
  revealedAnswer,
  waitingForGo,
  gameStep,
  muted,
  isGameEnded,
  isMediaReady,
  revealStartTime,
  answerAckPending,
  readyPlayerIds,
  selfId,
  teamStandings,
  onAnswer,
  onFieldAnswer,
  fieldsReveal,
  onSkipVote,
  onMediaReady,
  onMediaStart,
  onMediaError,
  onRevealVideoStart,
  speed,
  live,
  revealDurationSeconds,
  mediaOnScreen = false,
  paused = false,
}: RoundScreenProps) {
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
        onRevealVideoStart={onRevealVideoStart}
        mediaOnScreen={mediaOnScreen}
        shouldPause={paused}
        waitingForGo={waitingForGo}
        gameStep={gameStep}
        externalTimeRemaining={timeRemaining}
        externalIsRevealPhase={isRevealPhase}
        skipVotes={skipVotes}
        startTime={revealStartTime}
        isGameEnded={isGameEnded}
        isMediaReady={isMediaReady}
        answerSuggestions={answerSuggestions}
        revealedAnswer={revealedAnswer}
        validatedAnswers={validatedAnswers}
        myRevealedAnswer={selfId ? playerAnswers[selfId] : undefined}
        muted={muted}
        answerAckPending={answerAckPending}
        questionNumber={currentQuestionIndex + 1}
        totalQuestions={totalQuestions}
        readyPlayerIds={readyPlayerIds}
        selfId={selfId}
        speed={speed}
        revealDurationSeconds={revealDurationSeconds}
        stage={
          <>
            <Troupe
              players={players}
              selfId={selfId}
              questionIndex={currentQuestionIndex}
              isRevealPhase={isRevealPhase}
              foundPlayerIds={speed?.isSpeed ? speed.foundPlayerIds : []}
              answeredPlayers={answeredPlayers}
              playerAnswers={playerAnswers}
              validatedAnswers={validatedAnswers}
              roundPoints={speed?.roundPoints?.points}
              foundAt={speed?.roundPoints?.foundAt}
              reactions={live?.reactions}
            />
            {live && isRevealPhase && (
              <ReactionBar
                onReact={live.react}
                coolingDown={live.coolingDown}
                news={live.news?.questionIndex === currentQuestionIndex ? live.news.text : null}
              />
            )}
          </>
        }
      />

      <div className={gameStyles.gamePlayersPanel}>
        <PlayersPanel
          players={players}
          teamStandings={teamStandings}
          selfId={selfId}
          correctPlayers={correctPlayers}
          answeredPlayers={answeredPlayers}
          isRevealPhase={isRevealPhase}
          playerAnswers={playerAnswers}
          validatedAnswers={validatedAnswers}
          skipVotes={skipVotes}
          isGameEnded={false}
          speedRound={
            speed?.isSpeed
              ? {
                  foundPlayerIds: speed.foundPlayerIds,
                  roundPoints: speed.roundPoints?.points,
                  foundAt: speed.roundPoints?.foundAt,
                }
              : undefined
          }
        />
      </div>
    </>
  )
}
