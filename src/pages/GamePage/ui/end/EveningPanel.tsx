import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { Crown } from 'lucide-react'
import type { Evening } from '@/lib/game/recap'
import { getPlayerAvatarLabel } from '@/utils/playerAvatar'

/**
 * Le classement de la soirée (N-07) : points cumulés sur les parties du salon, victoires.
 * Un joueur parti reste dans le classement, grisé.
 */
export default function EveningPanel({ evening, selfId }: { evening: Evening; selfId: string }) {
  return (
    <section
      className={`iozy-verre ${styles.panel}`}
      aria-labelledby="evening-title"
      data-testid="evening"
    >
      <header className={styles.panelHeader}>
        <h3 id="evening-title" className={styles.panelTitle}>
          La soirée
        </h3>
        <span className={styles.panelBadge}>
          {evening.games} partie{evening.games > 1 ? 's' : ''}
        </span>
      </header>
      <ol className={styles.eveningList}>
        {evening.players.map((entry) => (
          <li
            key={entry.id}
            className={`${styles.eveningRow} ${entry.present ? '' : styles.absent}`}
            aria-label={`${entry.name}${entry.id === selfId ? ' (toi)' : ''} : ${entry.points} points${
              entry.wins > 0 ? `, ${entry.wins} victoire${entry.wins > 1 ? 's' : ''}` : ''
            }${entry.present ? '' : ', parti'}`}
          >
            <span className={styles.eveningAvatar} aria-hidden="true">
              {getPlayerAvatarLabel({ name: entry.name, avatar: entry.avatar })}
            </span>
            <span className={styles.eveningName} aria-hidden="true">
              {entry.name}
              {entry.id === selfId && <span className={styles.self}> · toi</span>}
            </span>
            {entry.wins > 0 && (
              <span className={styles.wins} aria-hidden="true">
                <Crown size={12} /> ×{entry.wins}
              </span>
            )}
            <span className={styles.eveningPoints} aria-hidden="true">
              {entry.points.toLocaleString('fr-FR')}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
