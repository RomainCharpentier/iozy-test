import styles from '@/pages/HomePage/ThemeShelf.module.scss'
import { useEffect, useState } from 'react'
import {
  Castle,
  Clapperboard,
  Disc3,
  Gamepad2,
  Moon,
  Music,
  Palette,
  Sparkles,
  Tv,
  type LucideIcon,
} from 'lucide-react'
import SceneRow, { sceneRowStyles as row } from '@/components/common/SceneRow'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import { isSubTheme, parentOf, themeNameOf } from '@/lib/game/subThemes'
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

/** L'image d'un thème : un décor peint et une icône à son ton (jamais d'emoji, charte) */
const THEME_LOOK: Record<string, { decor: string; Icon: LucideIcon; tone: string }> = {
  chansons: { decor: 'violet', Icon: Music, tone: 'var(--tone-violet)' },
  series: { decor: 'vert', Icon: Tv, tone: 'var(--tone-green)' },
  animes: { decor: 'aurore', Icon: Disc3, tone: 'var(--tone-pink)' },
  'animes-openings': { decor: 'rose', Icon: Sparkles, tone: 'var(--tone-pink)' },
  'animes-endings': { decor: 'cyan', Icon: Moon, tone: 'var(--tone-cyan)' },
  films: { decor: 'ambre', Icon: Clapperboard, tone: 'var(--tone-amber)' },
  jeux: { decor: 'cyan', Icon: Gamepad2, tone: 'var(--tone-cyan)' },
  disney: { decor: 'rose', Icon: Castle, tone: 'var(--tone-violet)' },
  'dessins-animes': { decor: 'ambre', Icon: Palette, tone: 'var(--tone-amber)' },
}
const lookOf = (id: Category) => THEME_LOOK[parentOf(id)] ?? THEME_LOOK.chansons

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

  const themeRow = (id: Category, isDaily = false) => {
    const { decor, Icon, tone } = lookOf(id)
    const name = themeNameOf(id, infos)
    return (
      <SceneRow
        bg={decor}
        icon={<Icon size={26} color={tone} aria-hidden="true" />}
        tone={isDaily ? 'daily' : undefined}
        testId={isDaily ? 'daily-theme' : undefined}
        title={
          <>
            {name}
            {isDaily && <span className={styles.badge}>Thème du jour</span>}
          </>
        }
        meta={`${summary.categories[id]} extraits`}
        action={
          <button
            type="button"
            className={row.pill}
            disabled={disabled}
            onClick={() => play([id])}
            aria-label={`Jouer : ${name}`}
          >
            Jouer
          </button>
        }
      />
    )
  }

  return (
    <section className={styles.shelf} aria-labelledby="home-themes-title">
      <h2 id="home-themes-title" className={styles.title}>
        Thèmes
      </h2>
      {daily && themeRow(daily, true)}
      <ul className={styles.grid}>
        {themes.map((id) => (
          <li key={id}>{themeRow(id)}</li>
        ))}
      </ul>
    </section>
  )
}
