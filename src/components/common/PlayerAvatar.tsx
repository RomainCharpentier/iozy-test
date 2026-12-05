import type { PlayerLook } from '@/lib/game/types'
import Character from '@/components/character/Character'
import { characterOrGuest, type Expression } from '@/components/character/parts'
import styles from '@/components/common/PlayerAvatar.module.scss'

interface PlayerAvatarProps {
  /** Ce qu'il porte : son personnage, et le fond et le cadre gagnés en jouant */
  look?: PlayerLook | null
  /** La classe de la pastille à l'endroit où elle s'affiche (taille, fond par défaut) */
  className?: string
  /** Le visage du personnage (réactions en partie) */
  expression?: Expression
}

/**
 * L'avatar d'un joueur : la tête de son personnage 2D, sur le fond et dans le cadre qu'il a
 * gagnés. Sans compte, l'avatar « Invité », le même pour tous. Décoratif : le nom est
 * toujours écrit à côté.
 */
export default function PlayerAvatar({
  look,
  className = '',
  expression,
}: PlayerAvatarProps) {
  const bg = look && look.bg !== 'aucun' ? look.bg : undefined
  const frame = look && look.frame !== 'aucun' ? look.frame : undefined
  const spec = characterOrGuest(look)
  return (
    <span
      className={`${className} ${styles.look}`.trim()}
      data-bg={bg}
      data-frame={frame}
      data-character="true"
      aria-hidden="true"
    >
      <Character spec={spec} crop="tete" expression={expression} className={styles.face} />
    </span>
  )
}
