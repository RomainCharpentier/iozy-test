import styles from '@/pages/ProfilePage/ui/Progress.module.scss'
import { Lock, Trophy } from 'lucide-react'
import type { AccountProgress } from '@/services/accountService'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Les succès du compte : ceux qu'il a décrochés en avant (avec leur date), les autres en
 * liste serrée, chacun avec ce qu'il faut faire. Un succès débloque aussi son titre.
 */
export default function Achievements({ progress }: { progress: AccountProgress }) {
  const won = progress.achievements.filter((a) => a.unlockedAt)
  const left = progress.achievements.filter((a) => !a.unlockedAt)

  return (
    <div className={styles.section}>
      <p className={styles.lead}>
        <span className={styles.count}>
          {won.length} sur {progress.achievements.length}
        </span>{' '}
        · chacun débloque le titre du même nom.
      </p>
      <div data-testid="profile-achievements" className={styles.achievementsBody}>
        {won.length > 0 ? (
          <ul className={styles.won}>
            {won.map((a) => (
              <li key={a.id} className={styles.wonItem}>
                <span className={styles.trophy} aria-hidden="true">
                  <Trophy size={16} />
                </span>
                <span className={styles.wonText}>
                  <strong>{a.name}</strong>
                  <span className={styles.when}>{formatDate(a.unlockedAt!)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            Aucun pour l’instant : finis une partie pour décrocher le premier.
          </p>
        )}
        {left.length > 0 && (
          <>
            <h2 className={styles.leftTitle}>À décrocher</h2>
            <ul className={styles.left}>
              {left.map((a) => (
                <li key={a.id} className={styles.leftItem}>
                  <Lock size={14} className={styles.leftLock} aria-hidden="true" />
                  <span>
                    <strong>{a.name}</strong>
                    <span className={styles.leftHow}>{a.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
