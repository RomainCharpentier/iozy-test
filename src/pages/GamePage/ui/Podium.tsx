import styles from '@/pages/GamePage/ui/Podium.module.scss'
import { useEffect, useRef } from 'react'
import { LayoutGrid, LogOut, RotateCcw } from 'lucide-react'
import { soundManager } from '@/utils/sounds'
import type { Player } from '@/lib/game/types'
import { buildPodium, rankLabel, type PodiumStep } from '@/lib/game/podium'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf } from '@/lib/avatar/player'
import PlayerMiniCard from '@/components/common/PlayerMiniCard'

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
  onRestart: () => void
  onChangeThemes?: () => void
  onQuit: () => void
  onSoundPlayed?: () => void
}

const points = (n: number) => `${n} point${n > 1 ? 's' : ''}`

/** Le titre : qui l'emporte, en une phrase. */
export function podiumTitle(leaders: Player[], selfId: string): string {
  if (leaders.length === 0) return 'Personne n’a marqué'
  if (leaders.length > 1) return 'Égalité en tête'
  return leaders[0].id === selfId ? 'Tu l’emportes' : `${leaders[0].name} l’emporte`
}

/**
 * Fin de partie (maquette GA-Podium) : le premier au centre, sur la plus haute
 * marche, le deuxième à gauche, le troisième à droite ; une égalité partage sa
 * marche. Les scores en très grand, le reste en liste, « Rejouer » en un clic
 * pour l'hôte (les invités attendent l'hôte, comme avant).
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
  onRestart,
  onChangeThemes,
  onQuit,
  onSoundPlayed,
}: PodiumProps) {
  const soundPlayedRef = useRef(false)
  const { steps, rest, leaders } = buildPodium(players)

  // Le son de fin, une seule fois
  useEffect(() => {
    if (shouldPlaySound && !soundPlayedRef.current) {
      soundManager.playSuccess()
      soundPlayedRef.current = true
      onSoundPlayed?.()
    }
  }, [shouldPlaySound, onSoundPlayed])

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
      data-rank={Math.min(step.rank, 3)}
      aria-label={`${rankLabel(step.rank)} : ${step.players.map(spokenName).join(', ')}, ${points(step.score)}`}
    >
      <div className={styles.stepPlayers}>
        {step.players.map((player) => (
          <div key={player.id} className={styles.stepPlayer}>
            {/* Le podium montre les chibis en pied : le premier exulte, le deuxième saute */}
            <ChibiView
              look={chibiOf(player.look)}
              pose={step.rank <= 2 ? 'happy' : 'neutral'}
              motion={step.rank === 1 ? 'cheer' : step.rank === 2 ? 'hop' : 'breath'}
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
      <div className={`iozy-verre--fort ${styles.block}`} aria-hidden="true">
        <span className={styles.rank}>{rankLabel(step.rank)}</span>
        <span className={styles.score}>{step.score}</span>
        <span className={styles.unit}>point{step.score > 1 ? 's' : ''}</span>
      </div>
    </li>
  )

  return (
    <section className={styles.podium} aria-labelledby="podium-title" data-testid="end-summary">
      <div className={styles.backdrop} aria-hidden="true" />
      <span className={styles.kicker}>
        {gameNumber && gameNumber >= 2 ? `Partie ${gameNumber} de la soirée` : 'Partie terminée'} ·{' '}
        {totalQuestions} extrait{totalQuestions > 1 ? 's' : ''}
      </span>
      <h2 id="podium-title" className={styles.title}>
        {podiumTitle(leaders, selfId)}
      </h2>

      {steps.length > 0 && (
        <ol className={styles.steps} aria-label="Podium">
          {steps.map(renderStep)}
        </ol>
      )}

      {rest.length > 0 && (
        <ol className={`iozy-verre ${styles.rest}`} aria-label="Suite du classement">
          {rest.map(({ player, rank }) => (
            <li key={player.id} className={styles.restRow}>
              {/* Personne n'a marqué : pas de « 1er » à zéro point (P2-12) */}
              <span className={styles.restRank}>{leaders.length > 0 ? rankLabel(rank) : ''}</span>
              <PlayerMiniCard player={player} roomCode={roomCode} isSelf={player.id === selfId}>
                <button type="button" className={styles.restWho}>
                  <PlayerAvatar className={styles.restAvatar} look={player.look} />
                  <span className={styles.restName} aria-hidden="true">
                    {nameOf(player)}
                  </span>
                  <span className="iozy-sr-only">{spokenName(player)}</span>
                </button>
              </PlayerMiniCard>
              <span className={styles.restScore}>
                {player.score}
                {showTotal && totalQuestions > 0 ? (
                  <span className={styles.restTotal}> / {totalQuestions}</span>
                ) : (
                  <span className={styles.restTotal}> point{player.score > 1 ? 's' : ''}</span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* Invité : rester est le chemin par défaut, l'attente passe devant la sortie (UX-11) */}
      {!isHost && (
        <p className={styles.waiting} role="status">
          <span className={styles.waitingDot} aria-hidden="true" />
          En attente de l'hôte pour une nouvelle partie…
        </p>
      )}

      {isHost && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.replay}
            onClick={() => {
              soundManager.playStart()
              onRestart()
            }}
          >
            <RotateCcw size={18} aria-hidden="true" />
            Rejouer
          </button>
          {onChangeThemes && (
            <button
              type="button"
              className={`iozy-verre ${styles.secondary}`}
              onClick={() => {
                soundManager.playClick()
                onChangeThemes()
              }}
            >
              <LayoutGrid size={18} aria-hidden="true" />
              Changer les thèmes
            </button>
          )}
        </div>
      )}
      {/* La seule sortie de l'écran de fin, en lien discret sous les actions */}
      <button
        type="button"
        className={styles.quit}
        onClick={() => {
          soundManager.playClick()
          onQuit()
        }}
      >
        <LogOut size={16} aria-hidden="true" />
        Quitter le salon
      </button>
    </section>
  )
}
