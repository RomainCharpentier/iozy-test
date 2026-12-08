import styles from '@/pages/ProfilePage/ui/PlayerCard.module.scss'
import { Eye } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import ChibiEffect from '@/components/avatar/ChibiEffect'
import ChibiView, { type ChibiMotion } from '@/components/avatar/ChibiView'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import type { Pose } from '@/lib/avatar/manifest'
import { chibiOf, sceneOf } from '@/lib/avatar/player'
import type { PlayerLook } from '@/lib/game/types'
import type { AccountProgress } from '@/services/accountService'

/** Les mouvements à revoir sur la scène : ceux de la fin de partie */
const MOVES: { label: string; motion: ChibiMotion; pose: Pose }[] = [
  { label: 'Victoire', motion: 'cheer', pose: 'happy' },
  { label: 'Défaite', motion: 'slump', pose: 'sad' },
]
/** Le temps de garder l'expression d'un mouvement rejoué, avant de revenir au visage neutre (ms) */
const MOVE_HOLD_MS = 1600

const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

interface PlayerCardProps {
  name: string
  /** Une phrase sous le nom, seulement quand elle apprend quelque chose (sans compte) */
  status?: string
  /** Fond, cadre, effet, titre et chibi : ce que la scène montre (un essai compris) */
  look: Pick<PlayerLook, 'bg' | 'frame' | 'chibi'> & {
    effect?: string
    title?: string | null
  }
  /** Avec un compte : niveau et chiffres */
  progress?: AccountProgress | null
  /** Une pièce à l'essai : son nom sur la scène, et de quoi la porter ou revenir */
  trial?: { label: string; actions: ReactNode } | null
}

/**
 * La scène du Profil (la cabine) : le chibi en pied devant le décor de son fond, sur une
 * plaque avec son nom, son titre et son niveau ; ses chiffres dessous. Une pièce essayée
 * dans l'inventaire s'y voit avant d'être portée.
 */
export default function PlayerCard({ name, status, look, progress, trial }: PlayerCardProps) {
  const scene = sceneOf(look.bg)
  const chibi = chibiOf(look)
  // Un petit saut à chaque pièce portée ou essayée ; au repos, il ne bouge pas (une respiration
  // en boucle faisait vibrer les contours d'un chibi de cette taille)
  const lookKey = `${chibi.avatar}-${chibi.palette}-${look.bg}-${look.frame}-${look.effect}`
  // Un mouvement rejoué par ses boutons ; il ne vaut que pour le look où on l'a demandé
  const [move, setMove] = useState<{
    n: number
    lookKey: string
    pose: Pose
    motion: ChibiMotion
  }>()
  const played = move?.lookKey === lookKey ? move : undefined
  const play = (next: (typeof MOVES)[number]) => {
    const n = (move?.n ?? 0) + 1
    setMove({ n, lookKey, pose: next.pose, motion: next.motion })
    // l'expression revient au neutre, le mouvement (même clé) ne se rejoue pas
    window.setTimeout(
      () => setMove((m) => (m?.n === n ? { ...m, pose: 'neutral' } : m)),
      MOVE_HOLD_MS
    )
  }
  return (
    <aside className={styles.card} aria-labelledby="profile-name">
      <div className={styles.stage}>
        <div className={styles.scene}>
          <div
            className={styles.world}
            style={scene ? { backgroundImage: `url(${scene})` } : undefined}
            aria-hidden="true"
          >
            {!scene && <span className={styles.spot} />}
            <div className={styles.figure}>
              <ChibiEffect effect={look.effect} />
              <ChibiView
                look={chibi}
                pose={played?.pose}
                motion={played?.motion ?? 'hop'}
                motionKey={played ? `${lookKey}-${played.n}` : lookKey}
                label=""
                className={styles.figureChibi}
              />
            </div>
          </div>
          <div className={styles.moves} role="group" aria-label="Revoir un mouvement">
            {MOVES.map((m) => (
              <button key={m.label} type="button" className={styles.move} onClick={() => play(m)}>
                {m.label}
              </button>
            ))}
          </div>
          {/* La pastille des salons : le cadre et le décor s'y voient */}
          <span className={styles.seen} title="Comme les autres te voient en partie">
            <PlayerAvatar
              className={styles.seenAvatar}
              look={{
                bg: look.bg,
                frame: look.frame,
                title: null,
                chibi: look.chibi,
              }}
            />
          </span>
          {trial && (
            <span className={styles.trialBadge} role="status">
              <Eye size={14} aria-hidden="true" />
              Essai : {trial.label}
            </span>
          )}
        </div>

        <div className={styles.plate}>
          <div className={styles.who}>
            <h1 id="profile-name" className={styles.name}>
              {name}
            </h1>
            {progress && (
              <span className={styles.levelBadge} data-testid="profile-level">
                Niveau {progress.level}
              </span>
            )}
          </div>
          {look.title && <p className={styles.title}>{look.title}</p>}
          {status && (
            <p className={styles.status} data-testid="profile-status">
              {status}
            </p>
          )}
          {progress && <Level progress={progress} />}
          {trial && <div className={styles.trialActions}>{trial.actions}</div>}
        </div>
      </div>

      {progress && <Stats progress={progress} />}
    </aside>
  )
}

/** La barre vers le niveau suivant (qui rapporte un paquet) */
function Level({ progress }: { progress: AccountProgress }) {
  const span = progress.to - progress.from
  const done = progress.xp - progress.from
  const percent = span > 0 ? Math.min(100, Math.round((done / span) * 100)) : 100
  return (
    <div className={styles.progress} data-testid="profile-progress">
      <div
        className={styles.bar}
        role="progressbar"
        aria-label={`Vers le niveau ${progress.level + 1}`}
        aria-valuemin={0}
        aria-valuemax={span}
        aria-valuenow={done}
      >
        <span className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
      <span className={styles.levelText}>
        {done} / {span} XP vers le niveau {progress.level + 1}
      </span>
    </div>
  )
}

function Stats({ progress }: { progress: AccountProgress }) {
  const { stats } = progress
  return (
    <dl className={styles.stats}>
      <div>
        <dt>Parties</dt>
        <dd>{stats.games}</dd>
      </div>
      <div>
        <dt>Victoires</dt>
        <dd>{stats.wins}</dd>
      </div>
      <div>
        <dt>Trouvés</dt>
        <dd>{stats.found}</dd>
      </div>
      <div>
        <dt>Record</dt>
        <dd>{stats.bestMs === null ? '—' : seconds(stats.bestMs)}</dd>
      </div>
    </dl>
  )
}
