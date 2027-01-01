import styles from '@/pages/HomePage/Universes.module.scss'
import type { CSSProperties } from 'react'
import { Play } from 'lucide-react'
import { universesOf } from '@/lib/game/universes'
import { categoriesWithQuestions, type BankSummary } from '@/services/bankService'
import type { Category, CategoryInfo } from '@/types'
import { soundManager } from '@/utils/sounds'

interface UniversesProps {
  /** undefined : en route, la rangée garde sa place */
  summary: BankSummary | undefined
  infos: CategoryInfo[]
  disabled: boolean
  /** Ouvre un salon sur ces seuls thèmes */
  onPlay: (categories: Category[]) => void
}

/** Jouer un seul univers : Animes, Musique, Disney… */
export default function Universes({ summary, infos, disabled, onPlay }: UniversesProps) {
  if (!summary) {
    return (
      <div className={styles.row} aria-hidden="true">
        <div className={`iozy-skeleton ${styles.waiting}`} />
      </div>
    )
  }
  return (
    <ul className={styles.row} aria-label="Jouer un thème">
      {universesOf(categoriesWithQuestions(summary), infos).map(
        ({ id, name, Icon, tone, categories }) => (
          <li key={id}>
            <button
              type="button"
              className={styles.universe}
              style={{ '--tone': tone } as CSSProperties}
              disabled={disabled}
              onClick={() => {
                soundManager.play('enter')
                onPlay(categories)
              }}
              aria-label={`Jouer : ${name}`}
            >
              <Icon size={22} aria-hidden="true" />
              {name}
              <Play size={16} aria-hidden="true" />
            </button>
          </li>
        )
      )}
    </ul>
  )
}
