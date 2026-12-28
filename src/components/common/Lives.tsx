import { Heart } from 'lucide-react'
import styles from '@/components/common/Lives.module.scss'
import { LIVES } from '@/lib/game/survival'

/** « Survie » : trois cœurs, vides une fois perdus ; `short` : un cœur et le nombre */
export default function Lives({
  lives,
  size = 16,
  short = false,
}: {
  lives: number
  size?: number | string
  short?: boolean
}) {
  return (
    <span
      className={styles.lives}
      role="img"
      aria-label={`${lives} vie${lives > 1 ? 's' : ''} sur ${LIVES}`}
      data-testid="lives"
      data-lives={lives}
    >
      {short ? (
        <>
          <Heart size={size} className={lives > 0 ? styles.full : styles.empty} />
          {lives}
        </>
      ) : (
        Array.from({ length: LIVES }, (_, i) => (
          <Heart key={i} size={size} className={i < lives ? styles.full : styles.empty} />
        ))
      )}
    </span>
  )
}
