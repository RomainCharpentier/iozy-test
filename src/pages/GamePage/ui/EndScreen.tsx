import EndOfGame from '@/pages/GamePage/ui/end/EndOfGame'
import type { EndOfGame as EndOfGameData } from '@/pages/GamePage/useEndOfGame'
import type { Player } from '@/lib/game/types'
import { getPlayerId } from '@/utils/playerId'
import type { TeamStanding } from '@/lib/game/teams'

interface EndScreenProps {
  /** Règle « rapidité » : le score est en points, pas « N / extraits » */
  pointsMode?: boolean
  /** En ligne : récapitulatif, soirée, contestations (phase 3) */
  end?: EndOfGameData
  /** Chrono de la partie : sert à retrouver le départ joué de chaque extrait */
  defaultTimeLimit?: number
  totalQuestions: number
  players: Player[]
  /** Équipes (N-04) : leur classement en tête de l'écran */
  teamStandings?: TeamStanding[]
  isHost: boolean
  shouldPlaySound: boolean
  onRestart: () => void
  onChangeThemes: () => void
  onQuit: () => void // Ouvre la confirmation de sortie
  onSoundPlayed: () => void
}

/** Écran de fin : le podium, sur toute la largeur */
export default function EndScreen({
  pointsMode = false,
  end,
  defaultTimeLimit,
  totalQuestions,
  players,
  teamStandings,
  isHost,
  shouldPlaySound,
  onRestart,
  onChangeThemes,
  onQuit,
  onSoundPlayed,
}: EndScreenProps) {
  return (
    <EndOfGame
      end={end}
      teamStandings={teamStandings}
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
