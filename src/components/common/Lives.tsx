import { Heart } from 'lucide-react'
import styles from '@/components/common/Lives.module.scss'
import { LIVES } from '@/lib/game/survival'

/** « Survie » : trois cœurs, vides une fois perdus */
export default function Lives({ lives, size = 16 }: { lives: number; size?: number }) {
  return (
    <span
      className={styles.lives}
      role="img"
      aria-label={`${lives} vie${lives > 1 ? 's' : ''} sur ${LIVES}`}
      data-testid="lives"
      data-lives={lives}
    >
      {Array.from({ length: LIVES }, (_, i) => (
        <Heart key={i} size={size} className={i < lives ? styles.full : styles.empty} />
      ))}
    </span>
  )
}
