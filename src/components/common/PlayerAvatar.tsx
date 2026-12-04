import type { PlayerLook } from '@/lib/game/types'
import { getPlayerAvatarLabel } from '@/utils/playerAvatar'
import styles from '@/components/common/PlayerAvatar.module.scss'

interface PlayerAvatarProps {
  avatar?: string
  name?: string
  /** Ce que le compte a débloqué et porte : fond, cadre, accessoire (le titre s'affiche à part) */
  look?: PlayerLook | null
  /** La classe de la pastille à l'endroit où elle s'affiche (taille, fond par défaut) */
  className?: string
}

/**
 * L'avatar d'un joueur, composé : son personnage, et s'il a un compte, le fond, le
 * cadre et l'accessoire qu'il a choisis. Décoratif : le nom est toujours écrit à côté.
 */
export default function PlayerAvatar({ avatar, name, look, className = '' }: PlayerAvatarProps) {
  const bg = look && look.bg !== 'aucun' ? look.bg : undefined
  const frame = look && look.frame !== 'aucun' ? look.frame : undefined
  return (
    <span
      className={`${className} ${styles.look}`.trim()}
      data-bg={bg}
      data-frame={frame}
      aria-hidden="true"
    >
      {getPlayerAvatarLabel({ avatar, name })}
      {look?.accessory && <span className={styles.accessory}>{look.accessory}</span>}
    </span>
  )
}
