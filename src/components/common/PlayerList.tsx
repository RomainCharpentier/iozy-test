import { Crown, UserMinus, Volume2, WifiOff } from 'lucide-react'
import type { Player } from '@/lib/game/types'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { teamById } from '@/lib/game/teams'
import styles from '@/components/common/PlayerList.module.scss'

/** Les joueurs d'un salon, en lignes de liste : avatar, nom, et l'étiquette
 *  « Hôte » ou « Déconnecté » quand elle s'applique. Partagée par le salon de
 *  l'hôte et celui de l'invité, pour qu'ils ne divergent pas. */
export default function PlayerList({
  players,
  emptyLabel = "Personne pour l'instant.",
  showSoundCheck = false,
  onRemove,
}: {
  players: Player[]
  emptyLabel?: string
  /** Salon : pastille « son testé » ou « son pas testé » par joueur (A-14) */
  showSoundCheck?: boolean
  /** Salon de l'hôte : « Retirer » sur chaque joueur sauf l'hôte (UX-02) */
  onRemove?: (player: Player) => void
}) {
  if (players.length === 0) {
    return <p className={styles.empty}>{emptyLabel}</p>
  }
  return (
    <ul className={styles.list}>
      {players.map((player) => {
        const offline = player.connected === false
        return (
          <li
            key={player.id}
            className={`${styles.row} ${player.isHost ? styles.host : ''} ${offline ? styles.offline : ''}`.trim()}
          >
            <PlayerAvatar
              className={styles.avatar}
              avatar={player.avatar}
              name={player.name}
              look={player.look}
            />
            <span className={styles.name}>
              {player.name}
              {player.look?.title && <span className={styles.title}>{player.look.title}</span>}
            </span>
            {teamById(player.team) && (
              <span
                className={`${styles.tag} ${styles.tagTeam}`}
                style={{ '--team-tone': teamById(player.team)?.tone } as React.CSSProperties}
              >
                <span className={styles.teamDot} aria-hidden="true" />
                {teamById(player.team)?.name}
              </span>
            )}
            {player.isHost && (
              <span className={styles.tag}>
                <Crown size={13} aria-hidden="true" />
                Hôte
              </span>
            )}
            {showSoundCheck && !offline && (
              <span
                className={`${styles.tag} ${player.soundChecked ? styles.tagSoundOk : styles.tagSoundUnknown}`}
                title={player.soundChecked ? 'Son testé' : 'Son pas encore testé'}
              >
                <Volume2 size={13} aria-hidden="true" />
                {player.soundChecked ? 'Entend' : 'Son ?'}
              </span>
            )}
            {offline && (
              <span className={`${styles.tag} ${styles.tagOffline}`}>
                <WifiOff size={13} aria-hidden="true" />
                Déconnecté
              </span>
            )}
            {onRemove && !player.isHost && (
              <button
                type="button"
                className={styles.remove}
                onClick={() => onRemove(player)}
                aria-label={`Retirer ${player.name} du salon`}
                title="Retirer du salon"
              >
                <UserMinus size={15} aria-hidden="true" />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
