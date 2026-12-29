import type { CSSProperties, ReactNode } from 'react'
import {
  ChevronDown,
  Crown,
  EyeOff,
  Gauge,
  Heart,
  LayoutGrid,
  Pencil,
  Timer,
  Users,
  Zap,
} from 'lucide-react'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import { teamById } from '@/lib/game/teams'
import type { GameModeId, GameModeInfo } from '@/lib/game/modes'
import type { Player } from '@/lib/game/types'
import styles from '@/components/common/LobbyStage.module.scss'

/** Le jeu en symboles, sans phrase : crayon, éclair, trois cœurs, quatre cases, surprises */
export function ModeSymbol({ id, size }: { id: GameModeId; size: number }) {
  return (
    <span className={styles.symbol} data-mode={id} aria-hidden="true">
      {id === 'classic' && <Pencil size={size} />}
      {id === 'speed' && <Zap size={size} fill="currentColor" />}
      {id === 'survival' && [0, 1, 2].map((i) => <Heart key={i} size={size} fill="currentColor" />)}
      {id === 'choices' && <LayoutGrid size={size} fill="currentColor" />}
      {id === 'frenzy' && [Gauge, EyeOff, Timer].map((Icon, i) => <Icon key={i} size={size} />)}
    </span>
  )
}

/**
 * La scène du salon, la même pour l'hôte et l'invité : le décor du jeu choisi, les joueurs en
 * pied à gauche, de quoi inviter à droite. Toujours sombre, comme `Stage`.
 */
export default function LobbyStage({
  mode,
  players,
  tools,
  invite,
  bar,
}: {
  mode: GameModeInfo
  players: Player[]
  /** En haut à gauche : la liste des joueurs, le test du son */
  tools: ReactNode
  invite: ReactNode
  /** Le chat et la sortie (`RoomBar`), dans le coin */
  bar: ReactNode
}) {
  return (
    <section className={styles.stage} data-theme="dark" aria-labelledby="room-code">
      <span className={styles.backdrop} aria-hidden="true">
        <img key={mode.decor} className={styles.decor} src={stageOf(mode.decor)} alt="" />
      </span>
      {bar}
      <div className={styles.invite}>{invite}</div>
      <div className={styles.tools}>{tools}</div>
      <div className={styles.cast}>
        <LobbyCast players={players} />
      </div>
    </section>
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
}: {
  players: Pick<Player, 'id' | 'name' | 'look' | 'isHost' | 'team' | 'connected'>[]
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
                  <ChibiView
                    look={chibiOf(p.look)}
                    pose="happy"
                    label=""
                    className={styles.chibi}
                  />
                  {shown.length > 12 && (
                    <ChibiView
                      look={chibiOf(p.look)}
                      crop="head"
                      pose="happy"
                      label=""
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
