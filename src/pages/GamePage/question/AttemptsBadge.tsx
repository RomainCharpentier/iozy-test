import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import type { TargetState } from '@/pages/GamePage/useSpeedRound'

/**
 * Règle « rapidité » (A-01) : où en est une cible (titre ou champ). « 3 essais » restants
 * (des pastilles se lisaient comme un chargement, UX-8), « … » pendant le jugement,
 * « ✓ +114 » une fois trouvée.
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
        {/* Le détail (temps, points) est dans la ligne d'état sous le champ */}✓
        {typeof target.points === 'number' ? ` +${target.points}` : ''}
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
      {pending ? (
        <>
          <span aria-hidden="true">…</span>
          <span className={styles.visuallyHidden}>
            {left} essai{left > 1 ? 's' : ''} restant{left > 1 ? 's' : ''}.
          </span>
        </>
      ) : left === 0 ? (
        'Plus d’essai'
      ) : (
        <>
          {left} essai{left > 1 ? 's' : ''}
          <span className={styles.visuallyHidden}> restant{left > 1 ? 's' : ''}</span>
        </>
      )}
    </span>
  )
}
