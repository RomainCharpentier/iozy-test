import styles from '@/pages/GamePage/ui/PauseOverlay.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { Pause, Play, TvMinimal } from 'lucide-react'
import type { RoomPause } from '@/pages/GamePage/useRoomControl'

/**
 * La partie en pause (F-05) : le chrono est figé pour tous. L'hôte reprend ; si l'écran
 * du salon s'est coupé, il peut aussi continuer sans lui (le son revient sur chaque appareil).
 */
export default function PauseOverlay({
  pause,
  isHost,
  onResume,
  onContinueWithoutScreen,
}: {
  pause: RoomPause
  isHost: boolean
  onResume: () => void
  onContinueWithoutScreen: () => void
}) {
  const screenLost = pause.reason === 'screen-lost'
  return (
    <div
      className={styles.scrim}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className={`iozy-verre--fort ${styles.card}`}>
        <span className={styles.icon} aria-hidden="true">
          {screenLost ? <TvMinimal size={28} /> : <Pause size={28} />}
        </span>
        <h2 id="pause-title" className={styles.title}>
          {screenLost ? 'L’écran du salon s’est coupé' : 'Pause'}
        </h2>
        <p className={styles.detail}>
          {screenLost
            ? 'Le chrono est arrêté pour tout le monde. L’écran reprend sa place dès qu’il se reconnecte.'
            : 'Le chrono est arrêté pour tout le monde.'}
          {!isHost && ' L’hôte reprendra la partie.'}
        </p>
        {isHost && (
          <div className={styles.actions}>
            {screenLost && (
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary}`}
                onClick={onContinueWithoutScreen}
              >
                Continuer sans écran
              </button>
            )}
            <button type="button" className={`${ds.btn} ${ds.btnPrimary}`} onClick={onResume}>
              <Play size={16} aria-hidden="true" />
              Reprendre
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
