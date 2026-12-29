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
  summary: BankSummary
  infos: CategoryInfo[]
  disabled: boolean
  onPlay: (categories: Category[]) => void
}

/** Le thème du jour, le même pour tous */
export default function Daily({ summary, infos, disabled, onPlay }: DailyProps) {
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
          pose="happy"
          label=""
          className={styles.chibi}
        />
        <div className={styles.foot}>
          <button
            type="button"
            className={styles.play}
            disabled={disabled}
            onClick={() => {
              soundManager.playStart()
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
