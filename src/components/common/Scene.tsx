import type { CSSProperties, ReactNode } from 'react'
import ChibiView from '@/components/avatar/ChibiView'
import { wideStageOf } from '@/lib/avatar/player'
import type { AvatarLook, Pose } from '@/lib/avatar/manifest'
import styles from '@/components/common/Scene.module.scss'

export interface SceneFigure {
  id: string
  look: AvatarLook
  pose?: Pose
  /** Sa taille par rapport aux autres (1 par défaut) */
  scale?: number
  /** Tourné vers la gauche (les chibis sont tous dessinés vers la droite) */
  mirrored?: boolean
  /** Sous ses pieds : un nom, une action */
  tag?: ReactNode
}

interface SceneProps {
  /** Le fond (id de décor) ; sans, le studio */
  bg?: string | null
  figures: SceneFigure[]
  className?: string
  labelledBy?: string
  testId?: string
  children?: ReactNode
}

/**
 * La scène (maquettes du 2026-12-29) : le décor posé sur son sol, les personnages debout dessus,
 * chacun avec son ombre. Sa hauteur vient de `className` ; `--floor` (distance des pieds au bas),
 * `--figure` (hauteur d'un personnage), `--gather` (troupe resserrée) et `--drop` (décor descendu)
 * s'y règlent.
 * Toujours sombre, en thème clair aussi : c'est un décor.
 */
export default function Scene({
  bg,
  figures,
  className = '',
  labelledBy,
  testId,
  children,
}: SceneProps) {
  return (
    <section
      className={`${styles.scene} ${className}`.trim()}
      style={{ '--decor': `url("${wideStageOf(bg)}")` } as CSSProperties}
      data-theme="dark"
      data-testid={testId}
      aria-labelledby={labelledBy}
    >
      <span className={styles.decor} aria-hidden="true" />
      <div className={styles.troupe}>
        {figures.map(({ id, look, pose, scale = 1, mirrored, tag }) => (
          <div
            key={id}
            className={styles.figure}
            data-figure
            style={{ '--scale': scale } as CSSProperties}
          >
            <ChibiView
              look={look}
              pose={pose}
              label=""
              className={`${styles.chibi} ${mirrored ? styles.mirrored : ''}`.trim()}
            />
            {tag && <div className={styles.tag}>{tag}</div>}
          </div>
        ))}
      </div>
      {children}
    </section>
  )
}
