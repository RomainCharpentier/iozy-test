import styles from '@/pages/HomePage/Shelf.module.scss'
import type { CSSProperties } from 'react'
import { Play } from 'lucide-react'
import ChibiView from '@/components/avatar/ChibiView'
import { dailyTheme } from '@/pages/HomePage/recommendations'
import { parentOf, subThemeLabel } from '@/lib/game/subThemes'
import { themeLookOf } from '@/lib/game/themeLook'
import type { BankSummary } from '@/services/bankService'
import type { Category, CategoryInfo } from '@/types'
import { soundManager } from '@/utils/sounds'

interface DailyProps {
  /** undefined : en route, la carte garde sa place */
  summary: BankSummary | undefined
  infos: CategoryInfo[]
  disabled: boolean
  onPlay: (categories: Category[]) => void
}

/** Le thème du jour, le même pour tous */
export default function Daily({ summary, infos, disabled, onPlay }: DailyProps) {
  if (!summary) {
    return (
      <div className={styles.section} aria-hidden="true">
        <span />
        <div className={`iozy-skeleton ${styles.card}`} />
      </div>
    )
  }
  const id = dailyTheme(summary)
  if (!id) return null
  const parent = infos.find((c) => c.id === parentOf(id))?.name ?? parentOf(id)
  return (
    <section className={styles.section} aria-labelledby="home-daily">
      <header className={styles.header}>
        <h2 id="home-daily" className={styles.title}>
          Thème du jour
        </h2>
      </header>
      <article
        className={`${styles.card} ${styles.daily}`}
        style={{ '--tone': themeLookOf(id).tone } as CSSProperties}
      >
        <strong className={styles.name}>
          {parent}
          <br />
          {subThemeLabel(id)}
        </strong>
        <ChibiView
          look={{ avatar: 'bobine', outfit: 'realisatrice' }}
          label=""
          className={styles.chibi}
        />
        <div className={styles.foot}>
          <button
            type="button"
            className={styles.play}
            disabled={disabled}
            onClick={() => {
              soundManager.play('enter')
              onPlay([id])
            }}
            aria-label={`Jouer : ${parent} · ${subThemeLabel(id)}, thème du jour`}
          >
            <Play size={16} fill="currentColor" aria-hidden="true" />
            Jouer
          </button>
        </div>
      </article>
    </section>
  )
}
