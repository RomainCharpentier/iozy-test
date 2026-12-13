import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/RoomPlayersPanel.module.scss'
import type { Player } from '@/lib/game/types'
import SectionHeader from '@/components/common/SectionHeader'
import PlayerList from '@/components/common/PlayerList'
import TeamPicker from '@/components/common/TeamPicker'
import { toast } from 'sonner'
import { useAccount, useAccountRename } from '@/lib/account/GameAccount'
import SoundCheckButton from '@/components/common/SoundCheckButton'
import { getPlayerId } from '@/utils/playerId'
import { VolumeX } from 'lucide-react'
import { useState } from 'react'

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
  /** Qui n'a pas testé son son : une ligne qui informe sans bloquer « Lancer » (UX-02) */
  soundNote?: string | null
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
  soundNote = null,
}: RoomPlayersPanelProps) {
  const account = useAccount()
  const rename = useAccountRename()
  // Le champ du nom ne s'ouvre qu'au crayon de sa ligne (ou tant qu'on n'a pas de nom)
  const [editing, setEditing] = useState(false)

  // Avec un compte, le pseudo change d'abord sur le compte (unicité vérifiée), puis au salon
  const submitName = async () => {
    const problem = await rename(playerName)
    if (problem) {
      toast.error(problem)
      return
    }
    onSetName()
    setEditing(false)
  }
  const connected = players.filter((p) => p.connected !== false).length

  return (
    <section className={`${ds.card} ${styles.panel}`} aria-labelledby="room-players">
      <SectionHeader
        title={<span id="room-players">Joueurs</span>}
        subtitle={
          players.length > 1
            ? `${connected} connecté${connected > 1 ? 's' : ''} sur ${players.length}.`
            : undefined
        }
      />

      <PlayerList
        players={players}
        showSoundCheck
        onRemove={onRemovePlayer}
        roomCode={roomCode}
        selfId={getPlayerId()}
        onRename={() => setEditing((e) => !e)}
      />
      {soundNote && (
        <p className={styles.soundNote}>
          <VolumeX size={16} aria-hidden="true" />
          {soundNote}
        </p>
      )}
      {roomCode && teams > 0 && (
        <TeamPicker roomCode={roomCode} count={teams} players={players} selfId={getPlayerId()} />
      )}
      <SoundCheckButton
        roomCode={roomCode}
        checked={players.some((p) => p.id === getPlayerId() && p.soundChecked)}
      />

      {/* Avec un compte, le nom est son pseudo : le changer ici change le compte. */}
      {(editing || !currentPlayerName) && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="room-player-name">
            {account ? 'Ton pseudo' : 'Ton nom'}
          </label>
          <div className={styles.inputRow}>
            <input
              id="room-player-name"
              type="text"
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder={currentPlayerName || 'Ton nom'}
              maxLength={20}
              className={ds.input}
              autoFocus={editing}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && playerName.trim()) {
                  e.preventDefault()
                  void submitName()
                }
              }}
            />
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => void submitName()}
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
