import styles from '@/pages/GamePage/ui/TeamStandings.module.scss'
import { Crown } from 'lucide-react'
import { TEAMS, type TeamStanding } from '@/lib/game/teams'

/**
 * Le classement des équipes (N-04) : pendant la manche, une ligne par équipe ;
 * à la fin, en tête de l'écran (le podium des joueurs reste dessous).
 */
export default function TeamStandings({
  standings,
  final = false,
  selfTeam,
}: {
  standings: TeamStanding[]
  final?: boolean
  selfTeam?: string | null
}) {
  if (standings.length === 0) return null
  const winner =
    final && standings[0].score > 0 && standings.filter((s) => s.rank === 1).length === 1
  // Pendant la manche, les pastilles gardent leur place : rien ne bouge à la révélation
  const shown = final
    ? standings
    : TEAMS.flatMap((team) => standings.filter((s) => s.team.id === team.id))
  return (
    <section
      className={`${styles.block} ${final ? styles.final : ''}`}
      aria-labelledby="team-standings-title"
      data-testid="team-standings"
    >
      <h2 id="team-standings-title" className={styles.title}>
        {final ? (winner ? `L’équipe ${standings[0].team.name} gagne` : 'Les équipes') : 'Équipes'}
      </h2>
      <ol className={styles.list}>
        {shown.map((s) => (
          <li
            key={s.team.id}
            className={`${styles.row} ${s.team.id === selfTeam ? styles.mine : ''}`}
            style={{ '--team-tone': s.team.tone } as React.CSSProperties}
          >
            <span className={styles.rank}>
              {final && winner && s.rank === 1 ? <Crown size={16} aria-label="1er" /> : s.rank}
            </span>
            <span className={styles.name}>
              <span className={styles.dot} aria-hidden="true" />
              {s.team.name}
              {s.team.id === selfTeam && <span className={styles.self}> · toi</span>}
            </span>
            {final && (
              <span className={styles.members}>{s.members.map((m) => m.name).join(', ')}</span>
            )}
            <span className={styles.score}>{s.score.toLocaleString('fr-FR')}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
