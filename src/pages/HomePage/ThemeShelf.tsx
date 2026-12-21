import styles from '@/pages/HomePage/ThemeShelf.module.scss'
import { useEffect, useState } from 'react'
import { Play, Sparkles } from 'lucide-react'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import { isSubTheme, themeNameOf } from '@/lib/game/subThemes'
import { soundManager } from '@/utils/sounds'

/** Un sous-thème plus petit ne devient jamais thème du jour */
const DAILY_MIN = 10

/** Le thème du jour : un sous-thème qui change chaque jour, le même pour tout le monde. */
export function dailyTheme(summary: BankSummary, date = new Date()): Category | null {
  const candidates = Object.entries(summary.categories)
    .filter(([id, n]) => isSubTheme(id) && n >= DAILY_MIN)
    .map(([id]) => id)
    .sort()
  if (candidates.length === 0) return null
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
  return candidates[day % candidates.length]
}

interface ThemeShelfProps {
  summary: BankSummary | null | undefined
  disabled: boolean
  /** Ouvre un salon sur ces thèmes */
  onPlay: (categories: Category[]) => void
}

/** Les thèmes de l'accueil : le thème du jour, puis un thème en un geste. */
export default function ThemeShelf({ summary, disabled, onPlay }: ThemeShelfProps) {
  const [infos, setInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)

  useEffect(() => {
    let alive = true
    loadCategories().then((list) => {
      if (alive && list.length > 0) setInfos(list)
    })
    return () => {
      alive = false
    }
  }, [])

  if (!summary || summary.total === 0) return null
  const order = (id: string) => {
    const i = infos.findIndex((c) => c.id === id)
    return i < 0 ? infos.length : i
  }
  const themes = categoriesWithQuestions(summary).sort((a, b) => order(a) - order(b))
  const daily = dailyTheme(summary)
  const play = (categories: Category[]) => {
    soundManager.playStart()
    onPlay(categories)
  }
  const emojiOf = (id: string) => infos.find((c) => c.id === id.split(':')[0])?.emoji ?? ''

  return (
    <section className={styles.shelf} aria-labelledby="home-themes-title">
      <h2 id="home-themes-title" className={styles.title}>
        Thèmes
      </h2>
      {daily && (
        <button
          type="button"
          className={styles.daily}
          disabled={disabled}
          onClick={() => play([daily])}
          data-testid="daily-theme"
        >
          <span className={styles.dailyBadge}>
            <Sparkles size={14} aria-hidden="true" />
            Thème du jour
          </span>
          <span className={styles.dailyName}>
            <span aria-hidden="true">{emojiOf(daily)}</span> {themeNameOf(daily, infos)}
          </span>
          <span className={styles.dailyMeta}>{summary.categories[daily]} extraits</span>
          <span className={styles.dailyPlay} aria-hidden="true">
            <Play size={18} fill="currentColor" />
          </span>
        </button>
      )}
      <ul className={styles.grid}>
        {themes.map((id) => (
          <li key={id}>
            <button
              type="button"
              className={styles.tile}
              disabled={disabled}
              onClick={() => play([id])}
              aria-label={`Jouer : ${themeNameOf(id, infos)}`}
            >
              <span className={styles.tileEmoji} aria-hidden="true">
                {emojiOf(id)}
              </span>
              <span className={styles.tileName}>{themeNameOf(id, infos)}</span>
              <span className={styles.tileCount}>{summary.categories[id]}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
