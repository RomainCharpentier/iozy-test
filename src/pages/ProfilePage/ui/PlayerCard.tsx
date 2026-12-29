import styles from '@/pages/ProfilePage/ui/PlayerCard.module.scss'
import type { CSSProperties, ReactNode } from 'react'
import ChibiEffect from '@/components/avatar/ChibiEffect'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, wideStageOf } from '@/lib/avatar/player'
import type { PlayerLook } from '@/lib/game/types'
import type { AccountProgress } from '@/services/accountService'

interface PlayerCardProps {
  name: string
  /** Fond, effet, titre (son libellé) et chibi portés */
  look: Pick<PlayerLook, 'bg' | 'chibi'> & { effect?: string; title?: string | null }
  /** Avec un compte : le niveau, dans son anneau d'XP */
  progress?: AccountProgress | null
  /** Les boutons posés en haut de la carte (Paquets, Personnaliser) */
  actions?: ReactNode
  /** Sur une soirée : ce qu'il y a fait, à la place du titre et du niveau */
  result?: { label: string; points: string } | null
}

/**
 * La carte du joueur, la même à gauche du Profil, de ses soirées et des Réglages : debout sur
 * son décor, en bas le nom, le titre et le niveau. Toujours sombre : c'est un décor.
 */
export default function PlayerCard({ name, look, progress, actions, result }: PlayerCardProps) {
  const line = result ? result.label : look.title
  return (
    <aside className={styles.card} aria-labelledby="profile-name" data-theme="dark">
      <div
        className={styles.world}
        style={{ backgroundImage: `url(${wideStageOf(look.bg)})` }}
        aria-hidden="true"
      >
        <div className={styles.figure}>
          <ChibiEffect effect={look.effect} />
          <ChibiView look={chibiOf(look)} pose="happy" label="" className={styles.chibi} />
        </div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
      <div className={styles.plate}>
        <div className={styles.who}>
          <h1
            id="profile-name"
            className={styles.name}
            style={{ '--letters': name.length } as CSSProperties}
          >
            {name}
          </h1>
          {line && <p className={styles.line}>{line}</p>}
        </div>
        {result ? (
          <strong className={styles.points}>{result.points}</strong>
        ) : (
          progress && <LevelRing progress={progress} />
        )}
      </div>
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
        <small>niv.</small>
        {progress.level}
      </b>
    </div>
  )
}
