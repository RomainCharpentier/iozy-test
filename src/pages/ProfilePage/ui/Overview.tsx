import { themeLookOf } from '@/lib/game/themeLook'
import ThemeIcon from '@/components/common/ThemeIcon'
import styles from '@/pages/ProfilePage/ui/Overview.module.scss'
import { ArrowRight, Lock, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EveningsPage from '@/pages/EveningsPage/EveningsPage'
import { loadCategories } from '@/services/categoryService'
import type { AccountProgress } from '@/services/accountService'
import type { CategoryInfo } from '@/types'

/** Les tons des barres de thèmes, dans l'ordre de la charte */
/** Succès montrés avant « +N » */
const MEDALS_SHOWN = 8

const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

/** La droite du Profil connecté : chiffres, thèmes, succès, dernières parties */
export default function Overview({ progress }: { progress: AccountProgress }) {
  const { stats } = progress
  return (
    <div className={styles.overview}>
      <section className={styles.card} aria-label="Chiffres">
        <dl className={styles.nums}>
          <div>
            <dt>partie{stats.games > 1 && 's'}</dt>
            <dd>{stats.games}</dd>
          </div>
          <div>
            <dt>victoire{stats.wins > 1 && 's'}</dt>
            <dd>{stats.wins}</dd>
          </div>
          <div>
            <dt>trouvé{stats.found > 1 && 's'}</dt>
            <dd>{stats.found}</dd>
          </div>
          <div>
            <dt>record</dt>
            <dd>{stats.bestMs === null ? '—' : seconds(stats.bestMs)}</dd>
          </div>
        </dl>
      </section>
      <Themes byTheme={stats.byTheme ?? {}} found={stats.found} />
      <Medals progress={progress} />
      <RecentGames />
    </div>
  )
}

function Themes({ byTheme, found }: { byTheme: Record<string, number>; found: number }) {
  const [themes, setThemes] = useState<CategoryInfo[]>([])
  useEffect(() => {
    let alive = true
    loadCategories().then((list) => alive && setThemes(list))
    return () => {
      alive = false
    }
  }, [])
  const rows = Object.entries(byTheme)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
  if (rows.length === 0) return null
  const max = rows[0][1]
  return (
    <section className={styles.card} aria-labelledby="profile-themes">
      <h2 id="profile-themes" className={styles.head}>
        Thèmes{' '}
        <span className={styles.headRight}>
          {found} trouvé{found > 1 && 's'}
        </span>
      </h2>
      <ul className={styles.bars}>
        {rows.map(([id, n]) => {
          const theme = themes.find((t) => t.id === id)
          return (
            <li key={id} className={styles.bar}>
              <span className={styles.barLabel}>
                <ThemeIcon categoryId={id} />
                {theme?.name ?? id}
              </span>
              <span className={styles.track} aria-hidden="true">
                <i
                  style={{
                    width: `${(n / max) * 100}%`,
                    background: themeLookOf(id).tone,
                  }}
                />
              </span>
              <span className={styles.barValue}>{n}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Medals({ progress }: { progress: AccountProgress }) {
  const [open, setOpen] = useState(false)
  const won = progress.achievements
    .filter((a) => a.unlockedAt)
    .sort((a, b) => String(b.unlockedAt).localeCompare(String(a.unlockedAt)))
  const left = progress.achievements.filter((a) => !a.unlockedAt)
  const shown = open ? won : won.slice(0, MEDALS_SHOWN)
  const more = won.length - shown.length + (open ? 0 : left.length)
  return (
    <section className={styles.card} aria-labelledby="profile-medals">
      <h2 id="profile-medals" className={styles.head}>
        Succès{' '}
        <span className={styles.headRight}>
          {won.length} / {progress.achievements.length}
        </span>
      </h2>
      <ul className={styles.medals} data-testid="profile-achievements">
        {shown.map((a) => (
          <li key={a.id} className={styles.medal} title={a.description}>
            <span className={styles.medalIcon} aria-hidden="true">
              <Trophy size={13} />
            </span>
            {a.name}
          </li>
        ))}
        {open &&
          left.map((a) => (
            <li key={a.id} className={`${styles.medal} ${styles.locked}`}>
              <Lock size={13} aria-hidden="true" />
              <span>
                {a.name} <span className={styles.how}>· {a.description}</span>
              </span>
            </li>
          ))}
        {more > 0 && (
          <li>
            <button
              type="button"
              className={`${styles.medal} ${styles.more}`}
              aria-expanded={open}
              aria-label={`Voir les ${more} autres succès`}
              onClick={() => setOpen(true)}
            >
              +{more}
            </button>
          </li>
        )}
      </ul>
    </section>
  )
}

/** Les trois dernières parties, et le lien vers toutes */
export function RecentGames() {
  return (
    <section className={styles.card} aria-labelledby="profile-games">
      <h2 id="profile-games" className={styles.head}>
        Dernières parties
        <Link to="/profil?onglet=parties" className={styles.headLink}>
          Tout voir
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </h2>
      <EveningsPage embedded limit={3} />
    </section>
  )
}
