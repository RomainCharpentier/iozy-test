import styles from '@/pages/ProfilePage/ui/Progress.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { Lock, Trophy } from 'lucide-react'
import SectionHeader from '@/components/common/SectionHeader'
import type { AccountProgress } from '@/services/accountService'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

/** Niveau (barre vers le suivant), quelques chiffres, et les succès débloqués ou non */
export default function ProgressSection({ progress }: { progress: AccountProgress }) {
  const span = progress.to - progress.from
  const done = progress.xp - progress.from
  const percent = span > 0 ? Math.min(100, Math.round((done / span) * 100)) : 100
  const unlocked = progress.achievements.filter((a) => a.unlockedAt).length
  const { stats } = progress

  return (
    <section
      className={`${ds.card} ${styles.card}`}
      aria-labelledby="profile-progress"
      data-testid="profile-progress"
    >
      <SectionHeader
        title={<span id="profile-progress">Ta progression</span>}
        subtitle="Chaque partie finie rapporte de l’expérience ; les succès débloquent de quoi habiller ton avatar."
      />

      <div className={styles.level}>
        <span className={styles.levelBadge} data-testid="profile-level">
          Niveau {progress.level}
        </span>
        <div className={styles.levelTrack}>
          <div
            className={styles.levelBar}
            role="progressbar"
            aria-label={`Vers le niveau ${progress.level + 1}`}
            aria-valuemin={0}
            aria-valuemax={span}
            aria-valuenow={done}
          >
            <span className={styles.levelFill} style={{ width: `${percent}%` }} />
          </div>
          <span className={styles.levelText}>
            {done} / {span} XP vers le niveau {progress.level + 1}
          </span>
        </div>
      </div>

      <dl className={styles.stats}>
        <div>
          <dt>Parties</dt>
          <dd>{stats.games}</dd>
        </div>
        <div>
          <dt>Victoires</dt>
          <dd>{stats.wins}</dd>
        </div>
        <div>
          <dt>Extraits trouvés</dt>
          <dd>{stats.found}</dd>
        </div>
        <div>
          <dt>Record</dt>
          <dd>{stats.bestMs === null ? '—' : seconds(stats.bestMs)}</dd>
        </div>
      </dl>

      <h3 className={styles.subTitle}>
        Succès{' '}
        <span className={styles.count}>
          {unlocked} sur {progress.achievements.length}
        </span>
      </h3>
      <ul className={styles.achievements} data-testid="profile-achievements">
        {progress.achievements.map((a) => (
          <li
            key={a.id}
            className={styles.achievement}
            data-unlocked={a.unlockedAt ? 'true' : undefined}
          >
            <span className={styles.achievementIcon} aria-hidden="true">
              {a.unlockedAt ? <Trophy size={18} /> : <Lock size={16} />}
            </span>
            <span className={styles.achievementText}>
              <strong>{a.name}</strong>
              <span>{a.description}</span>
              <span className={styles.achievementWhen}>
                {a.unlockedAt ? `Débloqué le ${formatDate(a.unlockedAt)}` : 'Pas encore'}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
