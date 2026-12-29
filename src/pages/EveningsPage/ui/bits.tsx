import styles from '@/pages/EveningsPage/Evenings.module.scss'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import type { PlayerLook } from '@/lib/game/types'

/** « 1er », « 2e » */
export const rankLabel = (rank: number) => (rank === 1 ? '1er' : `${rank}e`)

/** Le rang dans son carré : le premier en ambre ; null (animateur) : un tiret */
export function Rank({ rank }: { rank: number | null }) {
  return (
    <span className={styles.rank} data-first={rank === 1 ? 'true' : undefined}>
      {rank === null ? '—' : rankLabel(rank)}
    </span>
  )
}

/** Des visages qui se chevauchent ; `label` les dit (sinon décoratifs) */
export function Faces({ looks, label }: { looks: (PlayerLook | null)[]; label?: string }) {
  return (
    <span
      className={styles.faces}
      role={label ? 'img' : undefined}
      aria-label={label}
      title={label}
      aria-hidden={label ? undefined : true}
    >
      {looks.map((look, i) => (
        <PlayerAvatar key={i} look={bare(look)} pose="happy" className={styles.face} />
      ))}
    </span>
  )
}

/** Sans cadre ni fond : trop petits et serrés pour les porter */
const bare = (look: PlayerLook | null) => look && { ...look, bg: 'aucun', frame: 'aucun' }
