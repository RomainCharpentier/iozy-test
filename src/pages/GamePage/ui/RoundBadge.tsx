import { Timer } from 'lucide-react'
import styles from '@/pages/GamePage/ui/RoundBadge.module.scss'

const formatTime = (seconds: number) => {
  if (seconds <= 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Seuils d'urgence du chrono pendant la devinette (à la révélation, il reste neutre : plus rien à
// faire)
const TIMER_WARNING_THRESHOLD = 10
const TIMER_DANGER_THRESHOLD = 5

/** Où en est la partie, dans le coin de l'extrait : « Extrait 3 sur 10 » */
export default function RoundBadge({
  number,
  total,
  timeRemaining,
  isReveal = false,
  showTimer = false,
}: {
  number: number
  /** Absent en « Survie » : la partie dure jusqu'au dernier debout */
  total?: number
  timeRemaining: number
  /** Révélation : plus rien à faire, le chrono reste neutre (UX-10) */
  isReveal?: boolean
  /** Sans cadran d'écoute (l'extrait joue sur la télé), le chrono s'écrit ici ; sinon il n'est que lu */
  showTimer?: boolean
}) {
  const urgency = isReveal
    ? undefined
    : timeRemaining <= TIMER_DANGER_THRESHOLD
      ? 'danger'
      : timeRemaining <= TIMER_WARNING_THRESHOLD
        ? 'warning'
        : undefined
  return (
    <div className={styles.badge} data-testid="round-badge">
      <span>
        <span className={styles.word}>Extrait </span>
        <strong className={styles.number}>{number}</strong>
        {total !== undefined && ` sur ${total}`}
      </span>
      <span
        className={showTimer ? styles.timer : 'iozy-sr-only'}
        data-testid="round-timer"
        data-urgency={urgency}
      >
        <Timer size={16} aria-hidden="true" />
        {formatTime(timeRemaining)}
      </span>
    </div>
  )
}
