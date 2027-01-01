import styles from '@/pages/GamePage/ui/PauseOverlay.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useRef } from 'react'
import { Pause, Play, TvMinimal } from 'lucide-react'
import type { RoomPause } from '@/pages/GamePage/useRoomControl'

/**
 * La partie en pause (F-05) : le chrono est figé pour tous. L'hôte reprend ; si l'écran
 * du salon s'est coupé, il peut aussi continuer sans lui (le son revient sur chaque appareil).
 */
export default function PauseOverlay({
  pause,
  screenConnected = false,
  isHost,
  onResume,
  onContinueWithoutScreen,
}: {
  pause: RoomPause
  /** La télé est revenue : on peut reprendre avec elle */
  screenConnected?: boolean
  isHost: boolean
  onResume: () => void
  onContinueWithoutScreen: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // Le focus va au panneau, pas au bouton : une touche tapée à cet instant relancerait la partie
  useEffect(() => {
    const before = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [])
  const screenLost = pause.reason === 'screen-lost' && !screenConnected
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={styles.scrim}
      role="alertdialog"
      aria-labelledby="pause-title"
    >
      <div className={`iozy-verre--fort ${styles.card}`}>
        <span className={styles.icon} aria-hidden="true">
          {screenLost ? <TvMinimal size={28} /> : <Pause size={28} />}
        </span>
        <h2 id="pause-title" className={styles.title}>
          {screenLost ? 'L’écran du salon s’est coupé' : 'Pause'}
        </h2>
        {!isHost && <p className={styles.detail}>En attente de l’hôte…</p>}
        {isHost && (
          <div className={styles.actions}>
            {/* Le serveur refuse de reprendre tant que la télé manque */}
            <button
              type="button"
              className={`${ds.btn} ${ds.btnPrimary}`}
              onClick={screenLost ? onContinueWithoutScreen : onResume}
            >
              <Play size={16} aria-hidden="true" />
              {screenLost ? 'Continuer sans écran' : 'Reprendre'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
