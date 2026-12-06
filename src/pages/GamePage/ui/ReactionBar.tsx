import { Flame } from 'lucide-react'
import styles from '@/pages/GamePage/ui/ReactionBar.module.scss'
import { REACTIONS, type ReactionId } from '@/lib/game/liveFeel'

interface ReactionBarProps {
  onReact: (reaction: ReactionId) => void
  /** Juste après une réaction : les boutons attendent un instant */
  coolingDown?: boolean
  /** L'annonce des séries de l'extrait (« Léa : 3 d’affilée, en feu ! ») */
  news?: string | null
}

/**
 * Au reveal, sous la scène : l'annonce des séries et des phrases toutes faites que son
 * personnage joue chez tout le monde.
 */
export default function ReactionBar({ onReact, coolingDown = false, news }: ReactionBarProps) {
  return (
    <div className={styles.bar} data-testid="reaction-bar">
      {news && (
        <p className={styles.news} role="status" data-testid="streak-news">
          <Flame size={14} strokeWidth={2.5} aria-hidden="true" />
          {news}
        </p>
      )}
      <div className={styles.reactions} role="group" aria-label="Réagir">
        {REACTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={styles.reaction}
            onClick={() => onReact(id)}
            disabled={coolingDown}
            data-testid={`react-${id}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
