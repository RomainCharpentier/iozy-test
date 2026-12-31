import { formatScore, formatPoints } from '@/lib/game/rules'
import styles from '@/pages/GamePage/ui/Podium.module.scss'
import { useEffect, useRef, type ReactNode } from 'react'
import { DoorOpen, LogOut, RotateCcw } from 'lucide-react'
import { RoomBarButton } from '@/components/layout/RoomBar'
import barStyles from '@/components/layout/RoomBar.module.scss'
import { soundManager } from '@/utils/sounds'
import type { Player } from '@/lib/game/types'
import { buildPodium, podiumTitle, rankLabel, type PodiumStep } from '@/lib/game/podium'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf } from '@/lib/avatar/player'
import PlayerMiniCard from '@/components/common/PlayerMiniCard'
import Scene from '@/components/common/Scene'

interface PodiumProps {
  players: Player[]
  totalQuestions: number
  /** « 7 / 10 » en règle classique ; faux en règle rapidité (le score est en points) */
  showTotal?: boolean
  /** Rang de la partie dans la soirée (N-07) : « Partie 2 de la soirée » à partir de la 2e */
  gameNumber?: number
  /** Le joueur de cet écran (marqué « toi »). */
  selfId: string
  /** Le salon : un nom ouvre la carte du joueur */
  roomCode?: string | null
  isHost: boolean
  shouldPlaySound: boolean
  /** Son équipe gagne ; sans équipes, on regarde s'il est sur la première marche */
  teamWon?: boolean
  onRestart: () => void
  onChangeThemes?: () => void
  onQuit: () => void
  onSoundPlayed?: () => void
  /** Sous la scène : les extraits */
  recap?: ReactNode
  /** À leur droite, après la suite du classement : progression, soirée, moments */
  aside?: ReactNode
  /** Le chat replié, au bout des actions */
  chat?: ReactNode
  /** Téléphone : la ligne du chat, sous la scène */
  chatStrip?: ReactNode
}

/** Au-delà, la scène déborde */
const CAST_MAX = 5

/**
 * Fin de partie (maquette GA-Podium) : le premier au centre, sur la plus haute
 * marche, le deuxième à gauche, le troisième à droite ; une égalité partage sa
 * marche. « Rejouer » en un clic pour l'hôte (les invités attendent). Dessous, les extraits
 * à gauche ; à droite la suite du classement, la progression et les moments.
 */
export default function Podium({
  players,
  totalQuestions,
  showTotal = true,
  gameNumber,
  selfId,
  roomCode,
  isHost,
  shouldPlaySound,
  teamWon,
  onRestart,
  onChangeThemes,
  onQuit,
  onSoundPlayed,
  recap,
  aside,
  chat,
  chatStrip,
}: PodiumProps) {
  const soundPlayedRef = useRef(false)
  const { steps, rest, leaders } = buildPodium(players)

  const won = teamWon ?? leaders.some((p) => p.id === selfId)
  // Le son de fin, une seule fois
  useEffect(() => {
    if (shouldPlaySound && !soundPlayedRef.current) {
      soundManager.play(won ? 'victory' : 'podium')
      soundPlayedRef.current = true
      onSoundPlayed?.()
    }
  }, [shouldPlaySound, onSoundPlayed, won])

  const nameOf = (player: Player) => (
    <>
      {player.name}
      {player.id === selfId && <span className={styles.self}> · toi</span>}
    </>
  )

  // Le nom lu par un lecteur d'écran : « (toi) » remplace la marque « · toi », masquée.
  const spokenName = (player: Player) =>
    player.id === selfId ? `${player.name} (toi)` : player.name

  const renderStep = (step: PodiumStep) => (
    <li
      key={step.rank}
      className={styles.step}
      // Place prise par la marche : un ex æquo de plus compte pour un peu plus d'une demie
      style={{ '--places': 1 + (step.players.length - 1) * 0.6 } as React.CSSProperties}
      data-rank={Math.min(step.rank, 3)}
      aria-label={`${rankLabel(step.rank)} : ${step.players.map(spokenName).join(', ')}, ${formatPoints(step.score)}`}
    >
      <div className={styles.stepPlayers}>
        {step.players.map((player) => (
          <div key={player.id} className={styles.stepPlayer}>
            {/* Le podium montre les chibis en pied : le premier exulte, le deuxième saute */}
            <ChibiView
              look={chibiOf(player.look)}
              pose={step.rank <= 2 ? 'happy' : 'neutral'}
              motion={step.rank === 1 ? 'cheer' : null}
              label=""
              className={styles.figure}
            />
            {/* Le nom ouvre sa carte ; le rang et les points se lisent sur la marche */}
            <PlayerMiniCard player={player} roomCode={roomCode} isSelf={player.id === selfId}>
              <button type="button" className={styles.stepName}>
                <span aria-hidden="true">{nameOf(player)}</span>
                <span className="iozy-sr-only">{spokenName(player)}</span>
              </button>
            </PlayerMiniCard>
            {player.look?.title && (
              <span className={styles.stepTitle} aria-hidden="true">
                {player.look.title}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className={styles.block} aria-hidden="true">
        <span className={styles.rank}>{rankLabel(step.rank)}</span>
        <span className={styles.score}>{formatScore(step.score)}</span>
        <span className={styles.unit}>point{step.score >= 2 ? 's' : ''}</span>
      </div>
    </li>
  )

  const hostBg = players.find((p) => p.isHost)?.look?.bg
  const actors = players.filter((p) => !p.isAnimator)

  return (
    <div className={styles.podium} data-testid="end-summary">
      <Scene
        bg={hostBg}
        // Personne n'a marqué : pas de marches, toute la troupe sur la scène
        figures={
          steps.length > 0
            ? []
            : actors
                .slice(0, CAST_MAX)
                .map((p) => ({ id: p.id, look: chibiOf(p.look), pose: 'sad' as const }))
        }
        className={styles.stage}
        labelledBy="podium-title"
      >
        {steps.length > 0 && (
          <ol className={styles.steps} aria-label="Podium">
            {steps.map(renderStep)}
          </ol>
        )}
        <div className={styles.side}>
          <div className={styles.heading}>
            <h2 id="podium-title" className={styles.title}>
              {podiumTitle(leaders, selfId)}
            </h2>
            <p className={styles.meta}>
              {gameNumber && gameNumber >= 2
                ? `Partie ${gameNumber} de la soirée`
                : 'Partie terminée'}{' '}
              · {totalQuestions} extrait{totalQuestions > 1 ? 's' : ''}
            </p>
          </div>

          {/* Invité : rester est le chemin par défaut, l'attente passe devant la sortie (UX-11) */}
          {!isHost && (
            <p className={styles.waiting} role="status">
              <span className={styles.waitingDot} aria-hidden="true" />
              En attente de l'hôte pour une nouvelle partie…
            </p>
          )}

          <div className={styles.actions}>
            {isHost && (
              <button
                type="button"
                className={styles.replay}
                onClick={() => {
                  soundManager.play('launch')
                  onRestart()
                }}
              >
                <RotateCcw size={18} aria-hidden="true" />
                Rejouer
              </button>
            )}
            {isHost && onChangeThemes && (
              <button
                type="button"
                className={styles.secondary}
                onClick={() => {
                  soundManager.play('back')
                  onChangeThemes()
                }}
              >
                <DoorOpen size={18} aria-hidden="true" />
                Retour au salon
              </button>
            )}
            {chat}
          </div>
        </div>
        <div className={`${barStyles.bar} ${barStyles.actions}`}>
          <RoomBarButton
            icon={LogOut}
            text="Quitter"
            label="Quitter le salon"
            tone="danger"
            data-sound="leave"
            onClick={onQuit}
          />
        </div>
      </Scene>

      {chatStrip}

      {(recap || rest.length > 0 || aside) && (
        <div className={styles.below}>
          {recap}
          {(rest.length > 0 || aside) && (
            <div className={styles.aside}>
              {rest.length > 0 && (
                <ol className={styles.rest} aria-label="Suite du classement">
                  {rest.map(({ player, rank }) => (
                    <li key={player.id} className={styles.restRow}>
                      {/* Personne n'a marqué : pas de « 1er » à zéro point (P2-12) */}
                      <span className={styles.restRank}>
                        {leaders.length > 0 ? rankLabel(rank) : ''}
                      </span>
                      <PlayerMiniCard
                        player={player}
                        roomCode={roomCode}
                        isSelf={player.id === selfId}
                      >
                        <button type="button" className={styles.restWho}>
                          <PlayerAvatar className={styles.restAvatar} look={player.look} />
                          <span className={styles.restName} aria-hidden="true">
                            {nameOf(player)}
                          </span>
                          <span className="iozy-sr-only">{spokenName(player)}</span>
                        </button>
                      </PlayerMiniCard>
                      <span className={styles.restScore}>
                        {formatScore(player.score)}
                        {showTotal && totalQuestions > 0 ? (
                          <span className={styles.restTotal}> / {totalQuestions}</span>
                        ) : (
                          <span className={styles.restTotal}>
                            {' '}
                            point{player.score >= 2 ? 's' : ''}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              {aside}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
