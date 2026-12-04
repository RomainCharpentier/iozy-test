import gameStyles from '@/pages/GamePage/Game.module.scss'
import Score from '@/pages/GamePage/ui/Score'
import EndOfGame from '@/pages/GamePage/ui/end/EndOfGame'
import type { EndOfGame as EndOfGameData } from '@/pages/GamePage/useEndOfGame'
import type { GameMode, Player } from '@/lib/game/types'
import { isOnline } from '@/lib/game/gameMode'
import { getPlayerId } from '@/utils/playerId'

interface EndScreenProps {
  score: number
  /** Règle « rapidité » : le score est en points, pas « N / extraits » */
  pointsMode?: boolean
  /** En ligne : récapitulatif, soirée, contestations (phase 3) */
  end?: EndOfGameData
  /** Chrono de la partie : sert à retrouver le départ joué de chaque extrait */
  defaultTimeLimit?: number
  totalQuestions: number
  gameMode: GameMode
  players: Player[]
  isHost: boolean
  shouldPlaySound: boolean
  onRestart: () => void
  onChangeThemes: () => void
  onQuit: () => void // Ouvre la confirmation de sortie
  onSoundPlayed: () => void
}

/**
 * Écran de fin. En ligne (le seul parcours atteignable) : le podium, sur toute
 * la largeur. Solo (encore dans le code) : le récapitulatif centré.
 */
export default function EndScreen({
  score,
  pointsMode = false,
  end,
  defaultTimeLimit,
  totalQuestions,
  gameMode,
  players,
  isHost,
  shouldPlaySound,
  onRestart,
  onChangeThemes,
  onQuit,
  onSoundPlayed,
}: EndScreenProps) {
  if (isOnline(gameMode)) {
    return (
      <EndOfGame
        end={end}
        defaultTimeLimit={defaultTimeLimit}
        players={players}
        totalQuestions={totalQuestions}
        showTotal={!pointsMode}
        selfId={getPlayerId()}
        isHost={isHost}
        shouldPlaySound={shouldPlaySound}
        onRestart={onRestart}
        onChangeThemes={onChangeThemes}
        onQuit={onQuit}
        onSoundPlayed={onSoundPlayed}
      />
    )
  }

  return (
    <section className={gameStyles.endScreenMain} aria-label="Fin de partie">
      <Score
        score={score}
        totalQuestions={totalQuestions}
        gameMode={gameMode}
        players={players}
        isHost={isHost}
        onRestart={onRestart}
        onChangeThemes={onChangeThemes}
        onQuit={onQuit}
        shouldPlaySound={shouldPlaySound}
        onSoundPlayed={onSoundPlayed}
      />
    </section>
  )
}
