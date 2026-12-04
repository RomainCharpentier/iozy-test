import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/RoomPlayersPanel.module.scss'
import type { Player } from '@/lib/game/types'
import SectionHeader from '@/components/common/SectionHeader'
import PlayerList from '@/components/common/PlayerList'
import TeamPicker from '@/components/common/TeamPicker'
import { useIozyAccount } from '@/lib/account/IozyAccount'
import SoundCheckButton from '@/components/common/SoundCheckButton'
import { getPlayerId } from '@/utils/playerId'

interface RoomPlayersPanelProps {
  players: Player[]
  playerName: string
  currentPlayerName: string | null
  onPlayerNameChange: (name: string) => void
  onSetName: () => void
  roomCode?: string | null
  /** L'hôte retire un joueur (UX-02) */
  onRemovePlayer?: (player: Player) => void
  /** Nombre d'équipes (N-04) ; 0 = chacun pour soi */
  teams?: number
}

export default function RoomPlayersPanel({
  players,
  playerName,
  currentPlayerName,
  onPlayerNameChange,
  onSetName,
  roomCode = null,
  onRemovePlayer,
  teams = 0,
}: RoomPlayersPanelProps) {
  const account = useIozyAccount()
  const connected = players.filter((p) => p.connected !== false).length

  return (
    <section className={`${ds.card} ${styles.panel}`} aria-labelledby="room-players">
      <SectionHeader
        title={<span id="room-players">Joueurs</span>}
        subtitle={
          players.length <= 1
            ? 'Tu es seul pour l’instant : montre le QR ou envoie le lien.'
            : `${connected} connecté${connected > 1 ? 's' : ''} sur ${players.length}.`
        }
      />

      <PlayerList players={players} showSoundCheck onRemove={onRemovePlayer} />
      {roomCode && teams > 0 && (
        <TeamPicker roomCode={roomCode} count={teams} players={players} selfId={getPlayerId()} />
      )}
      <SoundCheckButton
        roomCode={roomCode}
        checked={players.some((p) => p.id === getPlayerId() && p.soundChecked)}
      />

      {/* Avec un compte Iozy, le nom est son pseudo : rien à valider ici. */}
      {account ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="room-player-name">
            Votre nom (le pseudo de ton compte Iozy)
          </label>
          <input
            id="room-player-name"
            type="text"
            value={playerName}
            readOnly
            className={ds.input}
          />
        </div>
      ) : (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="room-player-name">
            Votre nom{currentPlayerName ? ` (actuellement ${currentPlayerName})` : ''}
          </label>
          <div className={styles.inputRow}>
            <input
              id="room-player-name"
              type="text"
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder={currentPlayerName || 'Entrez votre nom'}
              maxLength={20}
              className={ds.input}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && playerName.trim()) {
                  e.preventDefault()
                  onSetName()
                }
              }}
            />
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={onSetName}
              disabled={!playerName.trim() || playerName.trim() === currentPlayerName}
            >
              {currentPlayerName ? 'Modifier' : 'Valider'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
