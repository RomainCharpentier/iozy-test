import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Gauge, Lightbulb } from 'lucide-react'
import styles from '@/pages/GamePage/question/StageLabels.module.scss'
import { formatTimecode } from '@/utils/timecode'
import { tempoLabel } from '@/lib/game/rules'

/** Identifiant partagé avec l'annonce (`MediaSyncOverlay`) : le thème y glisse d'un écran à l'autre */
export const THEME_LAYOUT_ID = 'round-theme'

const BLUR_OUT = { opacity: 0, filter: 'blur(6px)' }
const SHARP = { opacity: 1, filter: 'blur(0px)', y: 0 }

interface StageLabelsProps {
  /** Pendant la devinette seulement : thème et indice partent à la révélation */
  visible: boolean
  icon: ReactNode
  label: string
  /** « Opening 1 »… */
  detail?: string
  /** Absent : la question n'a pas d'indice */
  hint?: { text: string; secondsLeft: number }
  /** Manche « À l'image » : thème en haut et indice en bas de la scène, sur des voiles */
  spread?: boolean
  /** « Vitesse folle » : la vitesse, en ambre sous le cadran */
  rate?: number
}

/**
 * Le thème au-dessus du cadran d'écoute, l'indice dessous, à la même taille. Posés
 * autour du centre de la scène (`--dial-size`), ils ne déplacent rien. Le texte de
 * l'indice n'est dans la page qu'une fois ouvert ; avant, l'heure d'ouverture.
 */
export default function StageLabels({
  visible,
  icon,
  label,
  detail,
  hint,
  spread = false,
  rate,
}: StageLabelsProps) {
  const open = !!hint && hint.secondsLeft <= 0
  const edge = spread ? styles.slotEdge : ''
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="theme"
          className={`${styles.slot} ${styles.slotAbove} ${edge}`}
          exit={{ ...BLUR_OUT, y: -8, transition: { duration: 0.2 } }}
        >
          <motion.p
            layoutId={THEME_LAYOUT_ID}
            className={styles.theme}
            data-testid="round-theme"
            transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <span className={styles.icon} aria-hidden="true">
              {icon}
            </span>
            <span className="iozy-sr-only">Catégorie : </span>
            {label}
            {detail && <span className={styles.detail}>· {detail}</span>}
          </motion.p>
        </motion.div>
      )}
      {visible && (hint || rate) && (
        <motion.div
          key="hint"
          className={`${styles.slot} ${styles.slotBelow} ${edge}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ ...BLUR_OUT, y: 8, transition: { duration: 0.2 } }}
        >
          {rate && (
            <p className={styles.tempo} data-testid="round-tempo">
              <Gauge size={18} aria-hidden="true" />
              {tempoLabel(rate).name} {tempoLabel(rate).factor}
            </p>
          )}
          {hint && (
            <p className={styles.hint} role="note">
              <AnimatePresence initial={false}>
                {open ? (
                  <motion.span
                    key="open"
                    className={`${styles.hintLine} ${styles.hintOpen}`}
                    data-testid="round-hint"
                    initial={{ ...BLUR_OUT, y: 4 }}
                    animate={SHARP}
                    transition={{ duration: 0.35, delay: 0.12 }}
                  >
                    <Lightbulb className={styles.bulb} size={18} aria-hidden="true" />
                    <span className="iozy-sr-only">Indice : </span>
                    {hint.text}
                  </motion.span>
                ) : (
                  <motion.span
                    key="wait"
                    className={styles.hintLine}
                    data-testid="round-hint-wait"
                    exit={{ ...BLUR_OUT, y: -4, transition: { duration: 0.3 } }}
                  >
                    <Lightbulb size={18} aria-hidden="true" />
                    <span className="iozy-sr-only">Indice dans </span>
                    <span className={styles.time}>{formatTimecode(hint.secondsLeft)}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
