import styles from '@/components/common/Equalizer.module.scss'

/** Hauteurs relatives des barres, reprises en boucle : un motif irrégulier
 *  qui ne paraît pas mécanique. */
const HEIGHTS = [0.55, 1, 0.7, 0.9, 0.45, 0.8, 0.6]

interface EqualizerProps {
  /** Nombre de barres (3 à 7). */
  bars?: number
  /** Joue ou se fige (barres à mi-hauteur). */
  playing?: boolean
  className?: string
}

/**
 * Petit égaliseur décoratif de la charte : des barres qui montent et
 * descendent doucement (1,6 s), décalées. Couleur = `currentColor`, taille =
 * celle du conteneur (hauteur 1em par défaut). Ignoré des lecteurs d'écran ;
 * figé sous prefers-reduced-motion.
 */
export default function Equalizer({ bars = 5, playing = true, className = '' }: EqualizerProps) {
  return (
    <span
      className={`${styles.eq} ${playing ? '' : styles.paused} ${className}`.trim()}
      aria-hidden="true"
    >
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          style={{
            height: `${HEIGHTS[i % HEIGHTS.length] * 100}%`,
            animationDelay: `-${(i * 0.23).toFixed(2)}s`,
          }}
        />
      ))}
    </span>
  )
}
