import styles from '@/pages/ProfilePage/ui/PlayerCard.module.scss'
import { Eye } from 'lucide-react'
import type { ReactNode } from 'react'
import ChibiView from '@/components/avatar/ChibiView'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import { chibiOf, sceneOf } from '@/lib/avatar/player'
import type { PlayerLook } from '@/lib/game/types'
import type { AccountProgress } from '@/services/accountService'

const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`

interface PlayerCardProps {
  name: string
  status: string
  /** Fond, cadre, titre et chibi : ce que la scène montre (un essai compris) */
  look: Pick<PlayerLook, 'bg' | 'frame' | 'chibi'> & { title?: string | null }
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
  return (
    <aside className={styles.card} aria-labelledby="profile-name">
      <div className={styles.stage}>
        <span
          className={scene ? styles.scene : styles.spot}
          style={scene ? { backgroundImage: `url(${scene})` } : undefined}
          aria-hidden="true"
        />
        <div className={styles.figureBox} aria-hidden="true">
          <ChibiView look={chibiOf(look)} label="" className={styles.figure} />
        </div>
        {/* La pastille des salons : le cadre et la teinte du fond s'y voient */}
        <span className={styles.seen} title="Comme les autres te voient en partie">
          <PlayerAvatar
            className={styles.seenAvatar}
            look={{
              bg: look.bg,
              frame: look.frame,
              accessory: null,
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
          <p className={styles.status} data-testid="profile-status">
            {status}
          </p>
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
