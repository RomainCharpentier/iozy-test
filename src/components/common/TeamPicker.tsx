import styles from '@/components/common/TeamPicker.module.scss'
import { Check } from 'lucide-react'
import { getSocket } from '@/utils/socket'
import { activeTeams, membersByTeam } from '@/lib/game/teams'
import type { Player } from '@/lib/game/types'
import { soundManager } from '@/utils/sounds'

/**
 * Choisir son équipe dans le salon (N-04), hôte comme invité : une carte par
 * équipe, avec qui y est déjà. Un geste : `room:team`.
 */
export default function TeamPicker({
  roomCode,
  count,
  players,
  selfId,
}: {
  roomCode: string
  count: number
  players: Player[]
  selfId: string
}) {
  const teams = activeTeams(count)
  if (teams.length === 0) return null
  const me = players.find((p) => p.id === selfId)
  const rows = membersByTeam(players, count)

  const choose = (team: string) => {
    if (me?.team === team) return
    soundManager.playClick()
    getSocket()?.emit('room:team', { roomCode, team })
  }

  return (
    <div
      className={styles.picker}
      role="radiogroup"
      aria-label="Ton équipe"
      data-testid="team-picker"
    >
      {rows.map(({ team, members }) => {
        const mine = me?.team === team.id
        return (
          <button
            key={team.id}
            type="button"
            role="radio"
            aria-checked={mine}
            className={`${styles.team} ${mine ? styles.mine : ''}`}
            style={{ '--team-tone': team.tone } as React.CSSProperties}
            onClick={() => choose(team.id)}
            disabled={me?.isAnimator === true}
          >
            <span className={styles.name}>
              <span className={styles.dot} aria-hidden="true" />
              {team.name}
              {mine && <Check size={14} aria-label="ton équipe" />}
            </span>
            <span className={styles.members}>
              {members.length === 0
                ? 'Personne'
                : members.map((p) => `${p.avatar ?? ''} ${p.name}`.trim()).join(', ')}
            </span>
          </button>
        )
      })}
    </div>
  )
}
