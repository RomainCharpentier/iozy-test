import type { ReactNode } from 'react'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import type { PlayerLook } from '@/lib/game/types'
import type { Pose } from '@/lib/avatar/manifest'
import styles from '@/components/common/Stage.module.scss'

interface StageProps {
  /** Le fond porté (id de décor) ; sans, le studio */
  bg?: string | null
  /** À droite, posé sur le sol : un chibi en pied, une troupe */
  figure?: ReactNode
  /** Pour placer autrement les personnages (le podium de fin les veut plus larges) */
  figureClassName?: string
  /** Dans le coin haut droit */
  corner?: ReactNode
  children: ReactNode
  className?: string
  labelledBy?: string
}

/**
 * La scène (accueil 4b, 2026-12-21) : le décor peint en grand, un voile sombre à gauche pour
 * le texte et les actions, les personnages à droite. Toujours sombre, en thème clair aussi :
 * c'est un décor, pas une surface.
 */
export default function Stage({
  bg,
  figure,
  figureClassName = '',
  corner,
  children,
  className = '',
  labelledBy,
}: StageProps) {
  return (
    <section
      className={`${styles.stage} ${className}`.trim()}
      data-theme="dark"
      aria-labelledby={labelledBy}
    >
      <img className={styles.decor} src={stageOf(bg)} alt="" aria-hidden="true" />
      <span className={styles.veil} aria-hidden="true" />
      {figure && <div className={`${styles.figure} ${figureClassName}`.trim()}>{figure}</div>}
      <div className={styles.content}>{children}</div>
      {corner}
    </section>
  )
}

/** Le chibi d'un joueur en pied sur la scène (l'« Invité » sans compte) */
export function StageChibi({ look, pose = 'happy' }: { look?: PlayerLook | null; pose?: Pose }) {
  return <ChibiView look={chibiOf(look)} pose={pose} label="" className={styles.chibi} />
}

/** Les joueurs d'un salon côte à côte sur la scène ; au-delà de 6, les premiers et « +n » */
export function StageCast({
  looks,
  pose = 'happy',
}: {
  looks: { id: string; look?: PlayerLook | null }[]
  pose?: Pose
}) {
  const shown = looks.slice(0, 6)
  const more = looks.length - shown.length
  return (
    <div className={styles.cast} data-count={shown.length}>
      {shown.map((p, i) => (
        <ChibiView
          key={p.id}
          look={chibiOf(p.look)}
          pose={pose}
          delayMs={i * 180}
          label=""
          className={styles.castChibi}
        />
      ))}
      {more > 0 && <span className={styles.more}>+{more}</span>}
    </div>
  )
}
