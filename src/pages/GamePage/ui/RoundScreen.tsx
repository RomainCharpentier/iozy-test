import gameStyles from '@/pages/GamePage/Game.module.scss'
import QuestionCard, {
  type FieldsReveal,
  type RestoredAnswer,
} from '@/pages/GamePage/question/QuestionCard'
import PlayersPanel from '@/pages/GamePage/ui/PlayersPanel'
import Troupe from '@/pages/GamePage/ui/Troupe'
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
  correctPlayers: Set<string>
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
  /** Équipes (N-04) : leur classement au-dessus des joueurs */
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
  correctPlayers,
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
}: RoundScreenProps) {
  // Pendant le choix, l'extrait passé est rangé : la troupe et le classement reviennent au calme
  const shownReveal = isRevealPhase && !themePick
  const answered = themePick ? new Set<string>() : answeredPlayers
  const found = speed?.isSpeed && !themePick ? speed.foundPlayerIds : []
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
        stage={
          <>
            <Troupe
              players={players}
              selfId={selfId}
              questionIndex={currentQuestionIndex}
              isRevealPhase={shownReveal}
              foundPlayerIds={found}
              answeredPlayers={answered}
              playerAnswers={playerAnswers}
              validatedAnswers={validatedAnswers}
              roundPoints={speed?.roundPoints?.points}
              foundAt={speed?.roundPoints?.foundAt}
              bubbles={live?.bubbles}
              selfMissKey={speed?.lastGuess && !speed.lastGuess.correct ? speed.lastGuess.seq : 0}
            />
          </>
        }
      />

      <div className={gameStyles.gamePlayersPanel}>
        <PlayersPanel
          roomCode={roomCode}
          players={players}
          teamStandings={teamStandings}
          selfId={selfId}
          correctPlayers={correctPlayers}
          answeredPlayers={answered}
          isRevealPhase={shownReveal}
          choosingId={themePick?.playerId}
          playerAnswers={playerAnswers}
          validatedAnswers={validatedAnswers}
          skipVotes={themePick ? new Set() : skipVotes}
          isGameEnded={false}
          speedRound={
            speed?.isSpeed
              ? {
                  foundPlayerIds: found,
                  roundPoints: speed.roundPoints?.points,
                  foundAt: speed.roundPoints?.foundAt,
                }
              : undefined
          }
        />
        {live && nameOf && (
          <ChatPanel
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
        )}
      </div>
    </>
  )
}
