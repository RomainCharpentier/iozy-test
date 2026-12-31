import { formatScore } from '@/lib/game/rules'
import { Check, X } from 'lucide-react'
import styles from '@/pages/GamePage/ui/ControllerPad.module.scss'
import DancingChibi, { DanceButton } from '@/components/avatar/DancingChibi'
import Lives from '@/components/common/Lives'
import { useRoomDances } from '@/hooks/useRoomDances'
import { chibiOf } from '@/lib/avatar/player'
import type { Player } from '@/lib/game/types'
import { seatStateOf, type SeatRound } from '@/pages/GamePage/ui/Seats'

/**
 * Le téléphone devant une télé : son personnage et son score. Les autres joueurs, l'extrait et la
 * réponse sont sur la télé, où « Danser » fait bouger le personnage.
 */
export default function ControllerPad({
  roomCode,
  player,
  round,
}: {
  roomCode: string | null
  player: Player
  round: SeatRound
}) {
  const { dances, dance } = useRoomDances(roomCode)
  const { pose, tone, points } = seatStateOf(player.id, round)
  const verdict = tone === 'ok' ? 'Trouvé' : tone === 'ko' ? 'Raté' : null
  return (
    <section
      className={styles.pad}
      aria-label="Mon personnage"
      data-testid="controller-pad"
      data-tone={tone}
    >
      <DancingChibi
        look={chibiOf(player.look)}
        dances={dances[player.id] ?? 0}
        pose={pose}
        className={styles.body}
      />
      <div className={styles.text}>
        {verdict && (
          <span className={styles.verdict}>
            {tone === 'ok' ? (
              <Check size="1em" strokeWidth={3} />
            ) : (
              <X size="1em" strokeWidth={3} />
            )}
            {points ? `+${formatScore(points)}` : verdict}
          </span>
        )}
        <span className={styles.name}>{player.name}</span>
        <span className={styles.score}>
          {typeof player.lives === 'number' ? (
            <Lives lives={player.lives} size="0.7em" />
          ) : (
            <>
              {formatScore(player.score)}
              <small>{player.score >= 2 ? 'pts' : 'pt'}</small>
            </>
          )}
        </span>
        <DanceButton onDance={dance} className={styles.dance} />
      </div>
    </section>
  )
}
