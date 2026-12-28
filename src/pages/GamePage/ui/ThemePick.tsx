import { useEffect, useState, type CSSProperties } from 'react'
import styles from '@/pages/GamePage/ui/ThemePick.module.scss'
import ChibiView from '@/components/avatar/ChibiView'
import ThemeIcon from '@/components/common/ThemeIcon'
import { chibiOf } from '@/lib/avatar/player'
import { themeNameOf } from '@/lib/game/subThemes'
import type { Player } from '@/lib/game/types'
import { loadCategories } from '@/services/categoryService'
import { DEFAULT_CATEGORIES, type CategoryInfo } from '@/types'
import type { ThemePick as Pick } from '@/pages/GamePage/useRoomControl'

/** Le temps pour choisir, qui se vide ; chaque état du serveur le recale */
function TimeBar({ pick, paused }: { pick: Pick; paused: boolean }) {
  return (
    <span className={styles.track} aria-hidden="true">
      <span
        key={pick.remainingMs}
        className={styles.fill}
        style={
          {
            '--duration': `${pick.durationMs}ms`,
            '--elapsed': `${pick.remainingMs - pick.durationMs}ms`,
            animationPlayState: paused ? 'paused' : 'running',
          } as CSSProperties
        }
      />
    </span>
  )
}

/** « Le dernier choisit », pour le joueur désigné : trois thèmes, tout l'écran */
export function ThemePickChoice({
  pick,
  player,
  paused,
  onPick,
}: {
  pick: Pick
  player?: Player
  paused: boolean
  onPick: (theme: string) => void
}) {
  const [categories, setCategories] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => {
    loadCategories().then((cats) => cats.length > 0 && setCategories(cats))
  }, [])
  return (
    <section className={styles.choice} aria-labelledby="theme-pick" data-testid="theme-pick">
      <ChibiView look={chibiOf(player?.look)} label="" className={styles.chibi} />
      <h2 id="theme-pick" className={styles.title} role="status">
        À toi de choisir
      </h2>
      <div className={styles.cards}>
        {pick.themes.map((theme) => (
          <button
            key={theme}
            type="button"
            className={styles.card}
            aria-pressed={picked === theme}
            disabled={picked !== null}
            onClick={() => {
              setPicked(theme)
              onPick(theme)
            }}
          >
            <ThemeIcon categoryId={theme} className={styles.icon} />
            {themeNameOf(theme, categories)}
          </button>
        ))}
      </div>
      <TimeBar pick={pick} paused={paused} />
    </section>
  )
}

/** Chez les autres : qui choisit, à la place de l'extrait */
export function ThemePickWait({
  pick,
  player,
  paused,
}: {
  pick: Pick
  player?: Player
  paused: boolean
}) {
  return (
    <div className={styles.wait} role="status" data-testid="theme-pick-wait">
      <ChibiView look={chibiOf(player?.look)} label="" className={styles.chibi} />
      <p className={styles.waitTitle}>{player?.name ?? 'Le dernier'} choisit le thème</p>
      <TimeBar pick={pick} paused={paused} />
    </div>
  )
}
