import type { CSSProperties, ReactNode } from 'react'
import {
  ChevronDown,
  Crown,
  EyeOff,
  Gauge,
  Heart,
  LayoutGrid,
  MicVocal,
  Pencil,
  Timer,
  Users,
  Zap,
} from 'lucide-react'
import DancingChibi, { DanceButton } from '@/components/avatar/DancingChibi'
import Scene from '@/components/common/Scene'
import { useRoomDances } from '@/hooks/useRoomDances'
import { useLobbySounds } from '@/hooks/useRoomSounds'
import { chibiOf } from '@/lib/avatar/player'
import { teamById } from '@/lib/game/teams'
import type { GameModeId, GameModeInfo } from '@/lib/game/modes'
import type { Player } from '@/lib/game/types'
import styles from '@/components/common/LobbyStage.module.scss'

/** Le jeu en symboles, sans phrase : crayon, éclair, trois cœurs, quatre cases, micro, surprises */
export function ModeSymbol({ id, size }: { id: GameModeId; size: number }) {
  return (
    <span className={styles.symbol} data-mode={id} aria-hidden="true">
      {id === 'classic' && <Pencil size={size} />}
      {id === 'speed' && <Zap size={size} fill="currentColor" />}
      {id === 'survival' && [0, 1, 2].map((i) => <Heart key={i} size={size} fill="currentColor" />)}
      {id === 'choices' && <LayoutGrid size={size} fill="currentColor" />}
      {id === 'artists' && <MicVocal size={size} />}
      {id === 'frenzy' && [Gauge, EyeOff, Timer].map((Icon, i) => <Icon key={i} size={size} />)}
    </span>
  )
}

/**
 * La scène du salon, la même pour l'hôte et l'invité : le décor du jeu choisi, les joueurs en
 * pied à gauche, de quoi inviter à droite.
 */
export default function LobbyStage({
  roomCode,
  mode,
  players,
  tools,
  invite,
  bar,
}: {
  roomCode: string | null
  mode: GameModeInfo
  players: Player[]
  /** En haut à gauche : la liste des joueurs, le test du son */
  tools: ReactNode
  invite: ReactNode
  /** La sortie (`RoomBar`), dans le coin */
  bar: ReactNode
}) {
  const { dances, dance } = useRoomDances(roomCode)
  useLobbySounds(players, dances)
  return (
    <Scene
      bg={mode.decor}
      figures={[]}
      className={`${styles.stage} ${players.length > 12 ? styles.full : ''}`}
      labelledBy="room-code"
    >
      <div className={styles.tools}>
        {tools}
        <DanceButton onDance={dance} />
      </div>
      <div className={styles.cast}>
        <LobbyCast players={players} dances={dances} />
      </div>
      <div className={styles.invite}>{invite}</div>
      {bar}
    </Scene>
  )
}

/** « 5 joueurs » : ouvre la liste (son, noms, retrait) sous la scène */
export function PlayersToggle({
  count,
  open,
  onToggle,
}: {
  count: number
  open: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={open ? 'lobby-players' : undefined}
      onClick={onToggle}
      data-testid="players-toggle"
    >
      <Users size={16} aria-hidden="true" />
      {count} joueur{count > 1 ? 's' : ''}
      <ChevronDown size={16} className={styles.chevron} aria-hidden="true" />
    </button>
  )
}

/** Au-delà, « +N » : la liste des joueurs, sous la scène, les a tous */
const CAST_MAX = 20

/**
 * Les joueurs du salon sur la scène : un rang jusqu'à 6, puis une photo de groupe sur deux rangs
 * (les premiers arrivés devant ; sur téléphone, des têtes par rangs de 5). Tout est proportionnel à la largeur disponible.
 */
function LobbyCast({
  players,
  dances,
}: {
  players: Pick<Player, 'id' | 'name' | 'look' | 'isHost' | 'team' | 'connected'>[]
  dances: Record<string, number>
}) {
  const shown = players.slice(0, CAST_MAX)
  const more = players.length - shown.length
  const perRow = shown.length <= 6 ? 6 : Math.ceil(shown.length / 2)
  const front = shown.slice(0, perRow)
  const back = shown.slice(perRow)
  return (
    <div
      className={styles.crowd}
      data-size={shown.length <= 6 ? 'row' : shown.length <= 12 ? 'group' : 'crowd'}
      style={{ '--n': Math.max(3, front.length) } as CSSProperties}
      role="group"
      aria-label={`${players.length} joueur${players.length > 1 ? 's' : ''}`}
    >
      {[back, front].map(
        (row, i) =>
          row.length > 0 && (
            <div key={i} className={styles.row} data-back={i === 0 || undefined}>
              {row.map((p) => (
                <figure
                  key={p.id}
                  className={styles.person}
                  data-away={p.connected === false || undefined}
                >
                  <DancingChibi
                    look={chibiOf(p.look)}
                    dances={dances[p.id] ?? 0}
                    className={styles.chibi}
                  />
                  {shown.length > 12 && (
                    <DancingChibi
                      look={chibiOf(p.look)}
                      dances={dances[p.id] ?? 0}
                      crop="head"
                      className={styles.head}
                    />
                  )}
                  <figcaption className={styles.tag}>
                    {p.isHost && <Crown size={12} strokeWidth={2.5} aria-hidden="true" />}
                    {teamById(p.team) && (
                      <i style={{ background: teamById(p.team)?.tone }} aria-hidden="true" />
                    )}
                    <span>{p.name}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          )
      )}
      {more > 0 && <span className={styles.more}>+{more}</span>}
    </div>
  )
}
