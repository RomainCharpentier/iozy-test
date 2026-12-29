import styles from '@/pages/ProfilePage/ui/Overview.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import {
  Clapperboard,
  Crown,
  Ear,
  Flag,
  Gamepad2,
  Medal,
  Music,
  Repeat,
  Sparkles,
  Star,
  Target,
  Timer,
  Trophy,
  Tv,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ThemeIcon from '@/components/common/ThemeIcon'
import { themeLookOf } from '@/lib/game/themeLook'
import EveningsPage from '@/pages/EveningsPage/EveningsPage'
import { loadCategories } from '@/services/categoryService'
import type { AccountProgress } from '@/services/accountService'
import type { CategoryInfo } from '@/types'

/** Les univers que la progression compte (`server/domain/progress.js`), même à zéro */
const UNIVERSES: Record<string, string> = {
  animes: 'Animes',
  chansons: 'Musique',
  films: 'Films et Disney',
  series: 'Séries et dessins animés',
  jeux: 'Jeux vidéo',
}

const MEDAL_ICONS: Record<string, LucideIcon> = {
  'premiere-partie': Flag,
  'dans-le-mille': Target,
  eclair: Zap,
  'premiere-victoire': Trophy,
  'sans-faute': Star,
  'esprit-d-equipe': Users,
  habitue: Repeat,
  reflexes: Timer,
  'oreille-affutee': Ear,
  champion: Crown,
  pilier: Medal,
  'juke-box': Music,
  otaku: Sparkles,
  cinephile: Clapperboard,
  seriephile: Tv,
  'manette-d-or': Gamepad2,
}

const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

/** La droite du Profil connecté : chiffres, univers, succès, dernières soirées */
export default function Overview({ progress }: { progress: AccountProgress }) {
  const { stats } = progress
  return (
    <>
      <section className={page.panel} aria-label="Chiffres">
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
      <div className={styles.pair}>
        <Universes byTheme={stats.byTheme ?? {}} />
        <Medals progress={progress} />
      </div>
      <section className={`${page.panel} ${styles.recent}`} aria-labelledby="profile-games">
        <h2 id="profile-games" className={page.subtitle}>
          Dernières soirées
          <Link to="/profil?onglet=parties" className={styles.all}>
            Tout voir
          </Link>
        </h2>
        <EveningsPage limit={5} />
      </section>
    </>
  )
}

function Universes({ byTheme }: { byTheme: Record<string, number> }) {
  const [themes, setThemes] = useState<CategoryInfo[]>([])
  useEffect(() => {
    let alive = true
    loadCategories().then((list) => alive && setThemes(list))
    return () => {
      alive = false
    }
  }, [])
  const rows = [...new Set([...Object.keys(UNIVERSES), ...Object.keys(byTheme)])]
    .map((id) => ({ id, n: byTheme[id] ?? 0 }))
    .sort((a, b) => b.n - a.n)
  const max = Math.max(1, rows[0].n)
  return (
    <section className={page.panel} aria-labelledby="profile-themes">
      <h2 id="profile-themes" className={page.subtitle}>
        Tes univers
      </h2>
      <ul className={styles.bars}>
        {rows.map(({ id, n }) => (
          <li key={id} className={styles.bar}>
            <ThemeIcon categoryId={id} size={20} />
            <b>{UNIVERSES[id] ?? themes.find((t) => t.id === id)?.name ?? id}</b>
            <strong>{n}</strong>
            <span className={styles.track} aria-hidden="true">
              <i style={{ width: `${(n / max) * 100}%`, background: themeLookOf(id).tone }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Tous les succès : les gagnés d'abord, les autres avec ce qu'il faut faire */
function Medals({ progress }: { progress: AccountProgress }) {
  const won = progress.achievements.filter((a) => a.unlockedAt)
  const left = progress.achievements.filter((a) => !a.unlockedAt)
  return (
    <section className={page.panel} aria-labelledby="profile-medals">
      <h2 id="profile-medals" className={page.subtitle}>
        Succès{' '}
        <small className={styles.won}>
          {won.length} sur {progress.achievements.length}
        </small>
      </h2>
      <ul className={styles.medals} data-testid="profile-achievements">
        {[...won, ...left].map((a) => {
          const Icon = MEDAL_ICONS[a.id] ?? Trophy
          return (
            <li
              key={a.id}
              className={styles.medal}
              data-won={a.unlockedAt ? 'true' : undefined}
              title={a.description}
            >
              <Icon size={22} aria-hidden="true" />
              <b>{a.name}</b>
              {!a.unlockedAt && <small>{a.description}</small>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
