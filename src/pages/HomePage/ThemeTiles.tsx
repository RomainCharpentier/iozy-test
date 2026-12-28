import styles from '@/pages/HomePage/ThemeTiles.module.scss'
import ThemeIcon from '@/components/common/ThemeIcon'
import { dailyTheme } from '@/pages/HomePage/recommendations'
import { themeNameOf } from '@/lib/game/subThemes'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import type { Category, CategoryInfo } from '@/types'
import { soundManager } from '@/utils/sounds'

interface ThemeTilesProps {
  summary: BankSummary | null | undefined
  infos: CategoryInfo[]
  disabled: boolean
  /** Ouvre un salon sur ce seul thème */
  onPlay: (categories: Category[]) => void
}

/** « Par thème » : une tuile par thème de la banque, celui du jour en tête */
export default function ThemeTiles({ summary, infos, disabled, onPlay }: ThemeTilesProps) {
  if (!summary || summary.total === 0) return null
  const daily = dailyTheme(summary)
  const tiles = [...(daily ? [daily] : []), ...categoriesWithQuestions(summary)]

  return (
    <section className={styles.shelf} aria-labelledby="home-themes-title">
      <h2 id="home-themes-title" className={styles.title}>
        Par thème
      </h2>
      <ul className={styles.grid}>
        {tiles.map((id) => {
          const name = themeNameOf(id, infos)
          return (
            <li key={id}>
              <button
                type="button"
                className={styles.tile}
                data-daily={id === daily || undefined}
                data-testid={`theme-${id}`}
                disabled={disabled}
                onClick={() => {
                  soundManager.playStart()
                  onPlay([id])
                }}
                aria-label={`Jouer : ${name}${id === daily ? ', thème du jour' : ''}`}
              >
                <ThemeIcon categoryId={id} size={22} />
                <span className={styles.name}>
                  {id === daily && <small>Thème du jour</small>}
                  {name}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
