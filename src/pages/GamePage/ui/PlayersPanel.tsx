import gameStyles from '@/pages/GamePage/Game.module.scss'
import type { Player } from '@/lib/game/types'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { formatFoundAt } from '@/lib/game/rules'
import TeamStandings from '@/pages/GamePage/ui/TeamStandings'
import { characterOf } from '@/pages/GamePage/ui/Troupe'
import type { PlayerLook } from '@/lib/game/types'

/** En partie, la même tête que sur scène : le personnage du compte, sinon celui tiré de l'id */
const NO_LOOK: PlayerLook = { bg: 'aucun', frame: 'aucun', accessory: null, title: null }
import type { TeamStanding } from '@/lib/game/teams'

interface PlayersPanelProps {
  players: Player[]
  correctPlayers?: Set<string> // Joueurs qui ont répondu correctement (pour surlignage vert)
  answeredPlayers?: Set<string> // Joueurs qui ont soumis une réponse (pendant le guess)
  isRevealPhase?: boolean
  playerAnswers?: Record<string, string> // Réponses des joueurs
  validatedAnswers?: Record<string, boolean> // Validation des réponses
  skipVotes?: Set<string> // Joueurs qui ont voté skip
  isGameEnded?: boolean // Si la partie est terminée
  totalQuestions?: number // Nombre total de questions pour afficher le score final
  /** Règle « rapidité » : qui a trouvé (devinette), points et instant de la manche (révélation) */
  speedRound?: {
    foundPlayerIds: string[]
    roundPoints?: Record<string, number>
    foundAt?: Record<string, number>
  }
  /** Équipes (N-04) : classement des équipes au-dessus des joueurs */
  teamStandings?: TeamStanding[]
  selfId?: string
}

export default function PlayersPanel({
  players,
  correctPlayers = new Set(),
  answeredPlayers = new Set(),
  isRevealPhase = false,
  playerAnswers = {},
  validatedAnswers = {},
  skipVotes = new Set(),
  isGameEnded = false,
  totalQuestions = 0,
  speedRound,
  teamStandings,
  selfId,
}: PlayersPanelProps) {
  // L'animateur ne joue pas : il n'est pas classé
  const ranked = players.filter((p) => !p.isAnimator)
  if (ranked.length === 0) return null

  // Copie triée : ne pas muter le tableau reçu en props
  const sortedPlayers = [...ranked].sort((a, b) => b.score - a.score)
  const selfTeam = players.find((p) => p.id === selfId)?.team ?? null

  // Couronne réservée à un vainqueur net : score strictement positif et strictement
  // supérieur au deuxième (pas de couronne sur une égalité ou à 0 point partout).
  const topScore = sortedPlayers[0]?.score ?? 0
  const isUniqueWinner =
    topScore > 0 && (sortedPlayers.length < 2 || sortedPlayers[1].score < topScore)

  return (
    <div className={gameStyles.gameInterfaceSidebar} data-testid="game-players-panel">
      <div className={gameStyles.gameInterfaceSidebarHeader}>
        <div className={gameStyles.gameInterfaceSidebarTitleWrapper}>
          <span className={gameStyles.gameInterfaceSidebarTitle}>
            {isGameEnded ? 'Classement Final' : 'Classement'}
          </span>
          {!isGameEnded && (
            <span className={gameStyles.gameInterfaceSidebarCount}>{ranked.length}</span>
          )}
        </div>
      </div>
      {teamStandings && teamStandings.length > 0 && (
        <TeamStandings standings={teamStandings} selfTeam={selfTeam} />
      )}
      <div className={gameStyles.gameInterfacePlayers}>
        {sortedPlayers.map((player, index) => {
          const isCorrect = isRevealPhase && correctPlayers.has(player.id)
          const hasAnswered = !isRevealPhase && answeredPlayers.has(player.id)
          const playerAnswer = playerAnswers[player.id]
          const isValidated = validatedAnswers[player.id] !== undefined
          const isPlayerCorrect = validatedAnswers[player.id] === true
          const isRequestingSkip = skipVotes.has(player.id)
          // « Léa a trouvé » pendant la devinette, sans la réponse (A-01)
          const hasFound = !isRevealPhase && !!speedRound?.foundPlayerIds.includes(player.id)
          const gained = isRevealPhase ? speedRound?.roundPoints?.[player.id] : undefined
          const foundAt = isRevealPhase ? speedRound?.foundAt?.[player.id] : undefined

          return (
            <div
              key={player.id}
              className={`${gameStyles.gameInterfacePlayer} ${hasFound ? gameStyles.gameInterfacePlayerCorrect : ''} ${index === 0 && isGameEnded && isUniqueWinner ? `${gameStyles.gameInterfacePlayerTop} ${gameStyles.gameInterfacePlayerWinner}` : index === 0 ? gameStyles.gameInterfacePlayerTop : ''} ${isCorrect ? gameStyles.gameInterfacePlayerCorrect : ''} ${isRevealPhase && isValidated && !isPlayerCorrect ? gameStyles.gameInterfacePlayerIncorrect : ''} ${isRequestingSkip ? gameStyles.gameInterfacePlayerSkipRequesting : ''}`}
            >
              {/* Vainqueur : la couronne prend la place du rang (pas de chevauchement du nom).
                  Réservée à un score strictement positif et strictement supérieur au suivant :
                  pas de couronne sur une égalité (y compris à 0 point). */}
              {index === 0 && isGameEnded && isUniqueWinner ? (
                <div
                  className={`${gameStyles.gameInterfacePlayerRank} ${gameStyles.gameInterfaceWinnerCrown}`}
                  title="Vainqueur"
                  aria-label="Vainqueur, 1er"
                >
                  👑
                </div>
              ) : (
                <div className={gameStyles.gameInterfacePlayerRank}>#{index + 1}</div>
              )}
              <PlayerAvatar
                className={gameStyles.gameInterfacePlayerAvatar}
                avatar={player.avatar}
                name={player.name}
                look={{ ...NO_LOOK, ...player.look, character: characterOf(player) }}
                expression={
                  hasFound || isCorrect || (isRevealPhase && isPlayerCorrect)
                    ? 'joie'
                    : isRevealPhase && isValidated
                      ? 'triste'
                      : undefined
                }
              />
              <div className={gameStyles.gameInterfacePlayerInfo}>
                <div className={gameStyles.gameInterfacePlayerName}>{player.name}</div>
                {!isGameEnded && isRevealPhase && playerAnswer && (
                  <div
                    className={`${gameStyles.gameInterfacePlayerAnswer} ${isPlayerCorrect ? gameStyles.gameInterfacePlayerAnswerCorrect : gameStyles.gameInterfacePlayerAnswerIncorrect}`}
                  >
                    "{playerAnswer}"
                  </div>
                )}
                {!isGameEnded && isRevealPhase && typeof gained === 'number' && gained > 0 && (
                  <div
                    className={`${gameStyles.gameInterfacePlayerAnswer} ${gameStyles.gameInterfacePlayerAnswerCorrect}`}
                    data-testid="player-round-points"
                  >
                    +{gained}
                    {typeof foundAt === 'number' ? ` · ${formatFoundAt(foundAt)}` : ''}
                  </div>
                )}
                {!isGameEnded && hasFound && (
                  <div
                    className={`${gameStyles.gameInterfacePlayerAnswer} ${gameStyles.gameInterfacePlayerAnswerCorrect}`}
                    data-testid="player-found"
                  >
                    A trouvé
                  </div>
                )}
                {!isGameEnded && !isRevealPhase && !hasFound && isRequestingSkip && (
                  <div className={gameStyles.gameInterfacePlayerAnswer}>Veut passer</div>
                )}
                {!isGameEnded &&
                  !isRevealPhase &&
                  !speedRound &&
                  !isRequestingSkip &&
                  hasAnswered && (
                    <div className={gameStyles.gameInterfacePlayerAnswer}>Réponse envoyée</div>
                  )}
              </div>
              {/* Un seul format de score : « X / N » en fin de partie, le nombre de points sinon */}
              <div className={gameStyles.gameInterfacePlayerScore}>
                {player.score}
                {isGameEnded && totalQuestions > 0 && (
                  <span className={gameStyles.gameInterfacePlayerScoreTotal}>
                    {' '}
                    / {totalQuestions}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
