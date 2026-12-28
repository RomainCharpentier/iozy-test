import { LogoMark } from '@/components/common/Logo'
import Equalizer from '@/components/common/Equalizer'
import { useRoundClock } from '@/components/media/RoundClock'
import styles from '@/components/media/Soundwave.module.scss'

interface SoundwaveProps {
  isPlaying: boolean
}

const RADIUS = 92
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * Le cadran d'écoute, montré pendant que l'extrait joue sans image : un anneau
 * qui se vide en continu avec les secondes restantes au centre, un égaliseur
 * qui bat tant que le son joue, un halo qui respire. Hors manche (pas de
 * chrono fourni), la tuile de la marque remplace le compteur.
 */
export default function Soundwave({ isPlaying }: SoundwaveProps) {
  const clock = useRoundClock()
  const fraction =
    clock && clock.totalSeconds > 0
      ? Math.max(0, Math.min(1, clock.secondsRemaining / clock.totalSeconds))
      : 1
  // Arrondi comme le chrono de la barre du haut (secondes entières écoulées).
  const seconds = clock ? Math.max(0, Math.floor(clock.secondsRemaining)) : 0
  const urgent = clock !== null && seconds <= 5

  return (
    <div
      className={`${styles.dial} ${clock?.tempo ? styles.dialTempo : ''} ${urgent ? styles.dialUrgent : ''}`}
    >
      <span className={styles.halo} aria-hidden="true" />
      <svg className={styles.ring} viewBox="0 0 208 208" aria-hidden="true">
        <circle className={styles.ringTrack} cx="104" cy="104" r={RADIUS} />
        <circle
          className={styles.ringFill}
          cx="104"
          cy="104"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE.toFixed(1)}
          strokeDashoffset={(CIRCUMFERENCE * (1 - fraction)).toFixed(1)}
        />
      </svg>
      <div className={styles.center}>
        {clock ? (
          // Décoratif : le chrono est annoncé par la barre du haut et GameAnnouncer.
          <span className={styles.seconds} aria-hidden="true">
            {seconds}
          </span>
        ) : (
          <LogoMark size={56} />
        )}
        <Equalizer bars={6} playing={isPlaying} className={styles.eq} />
        {clock?.step !== undefined && (
          <span className={styles.steps} data-testid="round-steps" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <i
                key={i}
                className={
                  i < clock.step! ? styles.stepDone : i === clock.step ? styles.stepNow : undefined
                }
              />
            ))}
          </span>
        )}
      </div>
    </div>
  )
}
