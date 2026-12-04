import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { Check, X } from 'lucide-react'
import type { Contest } from '@/lib/game/recap'

/**
 * Pour l'hôte : les réponses que des joueurs proposent (A-02). Acceptée, l'écriture compte
 * pour le reste de la soirée et part dans « À vérifier » pour l'éditeur de la banque.
 */
export default function ContestsPanel({
  contests,
  onResolve,
}: {
  contests: Contest[]
  onResolve: (contestId: string, accept: boolean) => void
}) {
  const pending = contests.filter((c) => c.status === 'pending')
  if (pending.length === 0) return null
  return (
    <section
      className={`iozy-verre ${styles.panel} ${styles.contests}`}
      aria-labelledby="contests-title"
      data-testid="contests"
    >
      <header className={styles.panelHeader}>
        <h3 id="contests-title" className={styles.panelTitle}>
          Réponses à trancher
        </h3>
        <span className={styles.panelBadge}>{pending.length}</span>
      </header>
      <p className={styles.panelHint}>
        Acceptée, l’écriture compte pour le reste de la soirée (pas les points déjà joués) et part
        dans « À vérifier » pour l’éditeur de la banque.
      </p>
      <ul className={styles.contestList}>
        {pending.map((contest) => (
          <li key={contest.id} className={styles.contestRow}>
            <span className={styles.contestText}>
              <strong>« {contest.text} »</strong> pour {contest.answer}
              <span className={styles.muted}>
                {contest.playerName}, l’extrait {contest.questionIndex + 1}
              </span>
            </span>
            <button
              type="button"
              className={`${styles.smallButton} ${styles.accept}`}
              onClick={() => onResolve(contest.id, true)}
            >
              <Check size={14} aria-hidden="true" />
              Accepter
            </button>
            <button
              type="button"
              className={`iozy-verre ${styles.smallButton}`}
              onClick={() => onResolve(contest.id, false)}
            >
              <X size={14} aria-hidden="true" />
              Refuser
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
