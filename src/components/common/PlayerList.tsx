import { Crown, Pencil, UserMinus, Volume2, VolumeX, WifiOff } from 'lucide-react'
import type { Player } from '@/lib/game/types'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import PlayerMiniCard from '@/components/common/PlayerMiniCard'
import { teamById } from '@/lib/game/teams'
import styles from '@/components/common/PlayerList.module.scss'

/** Les joueurs d'un salon, en lignes de liste : avatar, nom (qui ouvre sa carte), une couronne
 *  pour l'hôte, le haut-parleur du test du son, « Déconnecté ». Partagée par le salon de
 *  l'hôte et celui de l'invité, pour qu'ils ne divergent pas. */
export default function PlayerList({
  players,
  emptyLabel = "Personne pour l'instant.",
  showSoundCheck = false,
  onRemove,
  roomCode = null,
  selfId,
  onRename,
}: {
  players: Player[]
  /** Le salon : la carte d'un joueur se lit avec */
  roomCode?: string | null
  selfId?: string
  /** Un crayon sur sa propre ligne (`selfId`) : changer son nom */
  onRename?: () => void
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
            <PlayerMiniCard player={player} roomCode={roomCode} isSelf={player.id === selfId}>
              <button type="button" className={styles.who}>
                <PlayerAvatar className={styles.avatar} look={player.look} />
                <span className={styles.name}>
                  {player.name}
                  {player.look?.title && <span className={styles.title}>{player.look.title}</span>}
                </span>
              </button>
            </PlayerMiniCard>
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
              <span
                className={`${styles.icon} ${styles.iconHost}`}
                role="img"
                aria-label="Hôte"
                title="Hôte"
              >
                <Crown size={16} aria-hidden="true" />
              </span>
            )}
            {showSoundCheck && !offline && (
              <span
                className={`${styles.icon} ${player.soundChecked ? styles.iconSoundOk : ''}`}
                role="img"
                aria-label={player.soundChecked ? 'Son testé' : 'Son pas encore testé'}
                title={player.soundChecked ? 'Son testé' : 'Son pas encore testé'}
                data-testid="sound-check"
              >
                {player.soundChecked ? (
                  <Volume2 size={16} aria-hidden="true" />
                ) : (
                  <VolumeX size={16} aria-hidden="true" />
                )}
              </span>
            )}
            {offline && (
              <span className={`${styles.tag} ${styles.tagOffline}`}>
                <WifiOff size={13} aria-hidden="true" />
                Déconnecté
              </span>
            )}
            {onRename && player.id === selfId && (
              <button
                type="button"
                className={styles.remove}
                onClick={onRename}
                aria-label="Changer ton nom"
                title="Changer ton nom"
              >
                <Pencil size={15} aria-hidden="true" />
              </button>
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
