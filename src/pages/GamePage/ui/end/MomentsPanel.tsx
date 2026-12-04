import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { EyeOff, Star, TrendingUp, Zap } from 'lucide-react'
import type { Moment, MomentKind } from '@/lib/game/recap'

const ICONS: Record<MomentKind, typeof Zap> = {
  flash: Zap,
  nobody: EyeOff,
  comeback: TrendingUp,
  perfect: Star,
}

/** Les moments de la partie (A-04) : trois au plus, calculés depuis le récapitulatif */
export default function MomentsPanel({ moments }: { moments: Moment[] }) {
  return (
    <section
      className={`iozy-verre ${styles.panel}`}
      aria-labelledby="moments-title"
      data-testid="moments"
    >
      <header className={styles.panelHeader}>
        <h3 id="moments-title" className={styles.panelTitle}>
          Les moments
        </h3>
      </header>
      <ul className={styles.moments}>
        {moments.map((moment) => {
          const Icon = ICONS[moment.kind]
          return (
            <li key={moment.kind} className={styles.moment} data-kind={moment.kind}>
              <span className={styles.momentIcon} aria-hidden="true">
                <Icon size={18} />
              </span>
              <span className={styles.momentText}>
                <strong>{moment.title}</strong>
                <span>{moment.detail}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
