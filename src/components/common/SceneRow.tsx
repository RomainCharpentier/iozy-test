import type { ReactNode } from 'react'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiOf, stageOf } from '@/lib/avatar/player'
import type { PlayerLook } from '@/lib/game/types'
import styles from '@/components/common/SceneRow.module.scss'

interface SceneRowProps {
  /** Le décor de la vignette */
  bg?: string | null
  /** Le chibi posé dans la vignette (un salon : son hôte) */
  look?: PlayerLook | null
  /** Ou une icône sur le décor (un thème) */
  icon?: ReactNode
  title: ReactNode
  meta?: ReactNode
  /** Entre le texte et l'action : joueurs, statut */
  extra?: ReactNode
  action?: ReactNode
  /** Un ami (cyan), le thème du jour (violet) */
  tone?: 'friend' | 'daily'
  testId?: string
}

/** Une ligne de la DA 4b : vignette du décor, nom et détail, pastille blanche à droite. */
export default function SceneRow({
  bg,
  look,
  icon,
  title,
  meta,
  extra,
  action,
  tone,
  testId,
}: SceneRowProps) {
  const scene = stageOf(bg ?? look?.bg)
  return (
    <div className={styles.row} data-tone={tone} data-testid={testId}>
      <span className={styles.thumb} data-theme="dark" aria-hidden="true">
        <img className={styles.thumbDecor} src={scene} alt="" />
        {icon ? (
          <span className={styles.thumbIcon}>{icon}</span>
        ) : (
          <ChibiView
            look={chibiOf(look)}
            crop="full"
            motion={null}
            label=""
            className={styles.thumbChibi}
          />
        )}
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
      {extra && <span className={styles.extra}>{extra}</span>}
      {action}
    </div>
  )
}

/** La pastille blanche (`pill`) et le point d'état (`dot`, `data-state`) des lignes */
export { styles as sceneRowStyles }
