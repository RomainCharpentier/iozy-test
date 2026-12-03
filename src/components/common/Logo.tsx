import { useId } from 'react'
import styles from '@/components/common/Logo.module.scss'

interface LogoProps {
  size?: 'small' | 'medium' | 'large'
  showText?: boolean
  className?: string
}

const SIZE_CLASSES = {
  small: styles.logoSmall,
  medium: styles.logoMedium,
  large: styles.logoLarge,
} as const

const SVG_SIZES = { small: 40, medium: 64, large: 96 } as const

/** Les quatre barres d'égaliseur de la marque, dans un carré de 32. */
export const LOGO_BARS = [
  { x: 6.5, height: 8.5 },
  { x: 12.5, height: 16 },
  { x: 18.5, height: 11.5 },
  { x: 24.5, height: 6 },
] as const

/**
 * La marque IozyTest, « Onde » : une tuile au dégradé rose → violet de la
 * charte, quatre barres d'égaliseur dedans. Elle dit l'écoute, et reste
 * lisible à 16 px.
 *
 * SVG en ligne et non <img src="/logo.svg"> : la tuile suit ainsi le thème
 * CHOISI DANS L'APP (--brand-from, --brand-to, --brand-ink), alors que
 * public/favicon.svg, qui vit dans le chrome du navigateur, suit celui du
 * système. Même dessin dans public/favicon.svg et public/logo.svg : toute
 * retouche se fait aux trois.
 */
export function LogoMark({ size, className }: { size: number; className?: string }) {
  const gradientId = useId()
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--brand-from)' }} />
          <stop offset="1" style={{ stopColor: 'var(--brand-to)' }} />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9.5" fill={`url(#${gradientId})`} />
      {LOGO_BARS.map((bar) => (
        <rect
          key={bar.x}
          x={bar.x - 1.5}
          y={16 - bar.height / 2}
          width="3"
          height={bar.height}
          rx="1.5"
          style={{ fill: 'var(--brand-ink)' }}
        />
      ))}
    </svg>
  )
}

export default function Logo({ size = 'medium', showText = true, className = '' }: LogoProps) {
  return (
    <div className={`${styles.logoContainer} ${SIZE_CLASSES[size]} ${className}`.trim()}>
      <div className={styles.logoIconWrapper}>
        <span role="img" aria-label="IozyTest">
          <LogoMark size={SVG_SIZES[size]} className={styles.logoImg} />
        </span>
      </div>
      {showText && (
        <h1 className={styles.logoText}>
          iozy<span className={styles.logoTextAccent}>test</span>
        </h1>
      )}
    </div>
  )
}
