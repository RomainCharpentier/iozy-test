import styles from '@/components/common/PackCover.module.scss'
import type { PackCover as Cover } from '@/services/packService'

const TONE_CLASS: Record<Cover['tone'], string> = {
  rose: styles.rose,
  violet: styles.violet,
  cyan: styles.cyan,
  ambre: styles.ambre,
  vert: styles.vert,
}

/**
 * La couverture d'un pack : un emoji sur un aplat de ton (N-01). Jamais de vignette
 * YouTube : une vignette suffit souvent à reconnaître l'extrait (vue invité, F-02).
 */
export default function PackCover({
  cover,
  name,
  size = 'md',
}: {
  cover: Cover
  name: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const glyph = cover.emoji?.trim() || name.trim().charAt(0).toUpperCase() || '♪'
  return (
    <span
      className={`${styles.cover} ${styles[size]} ${TONE_CLASS[cover.tone] ?? styles.violet}`}
      aria-hidden="true"
    >
      {glyph}
    </span>
  )
}
