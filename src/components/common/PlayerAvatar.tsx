import type { PlayerLook } from '@/lib/game/types'
import ChibiView from '@/components/avatar/ChibiView'
import type { Pose } from '@/lib/avatar/manifest'
import { chibiOf, sceneOf } from '@/lib/avatar/player'
import styles from '@/components/common/PlayerAvatar.module.scss'

interface PlayerAvatarProps {
  /** Ce qu'il porte : son chibi, et le fond et le cadre gagnés en jouant */
  look?: PlayerLook | null
  /** La classe de la pastille à l'endroit où elle s'affiche (taille, fond par défaut) */
  className?: string
  /** Le visage du chibi (réactions en partie) */
  pose?: Pose
}

/**
 * L'avatar d'un joueur : la tête de son chibi, devant le décor de son fond (recadré) et dans
 * le cadre qu'il a gagnés.
 * Sans compte, l'« Invité » gris, le même pour tous. Décoratif : le nom est toujours écrit à côté.
 */
export default function PlayerAvatar({ look, className = '', pose }: PlayerAvatarProps) {
  const bg = look && look.bg !== 'aucun' ? look.bg : undefined
  const frame = look && look.frame !== 'aucun' ? look.frame : undefined
  return (
    <span
      className={`${className} ${styles.look}`.trim()}
      data-bg={bg}
      data-frame={frame}
      data-character="true"
      style={bg ? { backgroundImage: `url(${sceneOf(bg)})` } : undefined}
      aria-hidden="true"
    >
      <ChibiView
        look={chibiOf(look)}
        pose={pose}
        crop="head"
        motion={null}
        label=""
        className={styles.face}
      />
    </span>
  )
}
