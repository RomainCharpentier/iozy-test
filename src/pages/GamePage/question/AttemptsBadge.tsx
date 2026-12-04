import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { formatFoundAt, MAX_ATTEMPTS } from '@/lib/game/rules'
import type { TargetState } from '@/pages/GamePage/useSpeedRound'

/**
 * Règle « rapidité » (A-01) : où en est une cible (titre ou champ). Trois pastilles pour
 * les essais restants, « … » pendant le jugement, « 2,0 s · +114 » une fois trouvée.
 */
export default function AttemptsBadge({
  target,
  pending,
}: {
  target: TargetState
  pending: boolean
}) {
  if (target.found) {
    return (
      <span className={`${styles.attempts} ${styles.attemptsFound}`} data-testid="attempts-found">
        ✓ {typeof target.atMs === 'number' ? formatFoundAt(target.atMs) : ''}
        {typeof target.points === 'number' ? ` · +${target.points}` : ''}
      </span>
    )
  }
  const left = target.attemptsLeft
  return (
    <span
      className={`${styles.attempts} ${left === 0 ? styles.attemptsOut : ''}`}
      title={
        left === 0
          ? 'Plus d’essai'
          : `${left} essai${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}`
      }
      data-testid="attempts-left"
      data-left={left}
    >
      {pending
        ? '…'
        : left === 0
          ? 'Plus d’essai'
          : Array.from({ length: MAX_ATTEMPTS }, (_, i) => (
              <span
                key={i}
                aria-hidden="true"
                className={`${styles.attemptDot} ${i < left ? styles.attemptDotLeft : ''}`}
              />
            ))}
      <span className={styles.visuallyHidden}>
        {left === 0
          ? 'Plus d’essai.'
          : `${left} essai${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}.`}
      </span>
    </span>
  )
}
