import type { ReactNode } from 'react'
import EndOfGame from '@/pages/GamePage/ui/end/EndOfGame'
import type { EndOfGame as EndOfGameData } from '@/pages/GamePage/useEndOfGame'
import type { Player } from '@/lib/game/types'
import { getPlayerId } from '@/utils/playerId'
import type { TeamStanding } from '@/lib/game/teams'

interface EndScreenProps {
  /** « Rapidité », « Artistes » : le score est en points, pas « N / extraits » */
  pointsMode?: boolean
  /** Le salon : la carte d'un joueur du podium se lit par lui */
  roomCode?: string | null
  /** En ligne : récapitulatif et soirée (phase 3) */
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
  onChangeThemes?: () => void
  onQuit: () => void // Ouvre la confirmation de sortie
  onSoundPlayed: () => void
  /** Le chat replié : un bouton au bout des actions, une ligne au téléphone */
  chat?: ReactNode
  chatStrip?: ReactNode
  /** Éditeurs et admins : les extraits déjà signalés, et en signaler un */
  flagged?: number[]
  onFlag?: (questionIndex: number) => void
}

/** Écran de fin : le podium, puis les extraits et ce qu'ils ont rapporté */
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
  roomCode,
  chat,
  chatStrip,
  flagged,
  onFlag,
}: EndScreenProps) {
  return (
    <EndOfGame
      end={end}
      roomCode={roomCode}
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
      chat={chat}
      chatStrip={chatStrip}
      flagged={flagged}
      onFlag={onFlag}
    />
  )
}
