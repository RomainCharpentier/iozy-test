import type { PlayerLook } from '@/lib/game/types'
import Character from '@/components/character/Character'
import type { Expression } from '@/components/character/parts'
import { getPlayerAvatarLabel } from '@/utils/playerAvatar'
import styles from '@/components/common/PlayerAvatar.module.scss'

interface PlayerAvatarProps {
  avatar?: string
  name?: string
  /** Ce que le compte a débloqué et porte : fond, cadre, accessoire (le titre s'affiche à part) */
  look?: PlayerLook | null
  /** La classe de la pastille à l'endroit où elle s'affiche (taille, fond par défaut) */
  className?: string
  /** Le visage du personnage 2D, s'il en a un (réactions en partie) */
  expression?: Expression
}

/**
 * L'avatar d'un joueur, composé : son personnage, et s'il a un compte, le fond, le
 * cadre et l'accessoire qu'il a choisis. Décoratif : le nom est toujours écrit à côté.
 */
export default function PlayerAvatar({
  avatar,
  name,
  look,
  className = '',
  expression,
}: PlayerAvatarProps) {
  const bg = look && look.bg !== 'aucun' ? look.bg : undefined
  const frame = look && look.frame !== 'aucun' ? look.frame : undefined
  return (
    <span
      className={`${className} ${styles.look}`.trim()}
      data-bg={bg}
      data-frame={frame}
      data-character={look?.character ? 'true' : undefined}
      aria-hidden="true"
    >
      {look?.character ? (
        // Le personnage remplace l'emoji et son accessoire : sa tête, dans la pastille
        <Character spec={look.character} crop="tete" expression={expression} className={styles.face} />
      ) : (
        <>
          {getPlayerAvatarLabel({ avatar, name })}
          {look?.accessory && <span className={styles.accessory}>{look.accessory}</span>}
        </>
      )}
    </span>
  )
}
