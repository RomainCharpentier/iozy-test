import styles from '@/pages/ProfilePage/ui/PlayerCard.module.scss'
import { Eye, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import ChibiEffect from '@/components/avatar/ChibiEffect'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, sceneOf } from '@/lib/avatar/player'
import type { PlayerLook } from '@/lib/game/types'
import type { AccountProgress } from '@/services/accountService'

interface PlayerCardProps {
  name: string
  /** Fond, cadre, effet, titre et chibi : ce que la carte montre (un essai compris) */
  look: Pick<PlayerLook, 'bg' | 'frame' | 'chibi'> & {
    effect?: string
    title?: string | null
  }
  /** Avec un compte : le niveau, dans son anneau d'XP */
  progress?: AccountProgress | null
  /** Les boutons posés en haut de la carte (Paquets, Personnaliser) */
  actions?: ReactNode
  /** Une pièce à l'essai : son nom sur la carte, et de quoi la porter ou revenir */
  trial?: { label: string; actions: ReactNode } | null
}

/**
 * La carte du joueur (profil-simple, 2026-12-13) : le décor porté en grand, le chibi en pied
 * posé sur sa ligne de sol, et en bas le nom, le titre et le niveau dans l'anneau d'XP.
 * Une pièce essayée dans l'inventaire s'y voit avant d'être portée.
 */
export default function PlayerCard({ name, look, progress, actions, trial }: PlayerCardProps) {
  const scene = sceneOf(look.bg)
  const chibi = chibiOf(look)
  // Un petit saut à chaque pièce portée ou essayée ; immobile au repos
  const lookKey = `${chibi.avatar}-${chibi.palette}-${look.bg}-${look.frame}-${look.effect}`
  return (
    <aside className={styles.card} aria-labelledby="profile-name">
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
              motion="hop"
              motionKey={lookKey}
              label=""
              className={styles.figureChibi}
            />
          </div>
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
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
            {look.title && (
              <p className={styles.title}>
                <Trophy size={14} aria-hidden="true" />
                {look.title}
              </p>
            )}
          </div>
          {progress && <LevelRing progress={progress} />}
        </div>
      </div>
      {trial && <div className={styles.trialActions}>{trial.actions}</div>}
    </aside>
  )
}

/** Le niveau dans l'anneau de l'XP vers le suivant (qui rapporte un paquet) */
function LevelRing({ progress }: { progress: AccountProgress }) {
  const span = progress.to - progress.from
  const done = progress.xp - progress.from
  const ratio = span > 0 ? Math.min(1, done / span) : 1
  const r = 34
  const length = 2 * Math.PI * r
  return (
    <div
      className={styles.level}
      role="progressbar"
      aria-label={`Niveau ${progress.level}, ${done} sur ${span} XP vers le niveau ${progress.level + 1}`}
      aria-valuemin={0}
      aria-valuemax={span}
      aria-valuenow={done}
      data-testid="profile-level"
    >
      <svg viewBox="0 0 78 78" aria-hidden="true">
        <circle cx="39" cy="39" r={r} className={styles.ringTrack} />
        <circle
          cx="39"
          cy="39"
          r={r}
          className={styles.ringFill}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - ratio)}
        />
      </svg>
      <b aria-hidden="true">
        <small>Niv.</small>
        {progress.level}
      </b>
    </div>
  )
}
