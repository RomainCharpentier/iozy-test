import type { ReactNode } from 'react'
import gameStyles from '@/pages/GamePage/Game.module.scss'
import styles from '@/pages/GamePage/question/MediaSyncOverlay.module.scss'
import { motion } from 'motion/react'
import type { ReadyStatus } from '@/pages/GamePage/question/readyStatus'
import { THEME_LAYOUT_ID } from '@/pages/GamePage/question/StageLabels'
import { VARIANT_INFO, tempoLabel, type RoundVariant } from '@/lib/game/rules'
import { VARIANT_ICONS } from '@/lib/game/variantIcons'

interface MediaSyncOverlayProps {
  gameStep: string
  mediaReady: boolean
  questionNumber?: number
  totalQuestions?: number
  categoryLabel?: string
  categoryIcon?: ReactNode
  readyStatus?: ReadyStatus // En ligne : qui la salle attend pendant le chargement
  /** Manche spéciale : son nom et sa règle sous le thème */
  variant?: RoundVariant
  /** « Vitesse folle » : annoncée en grand, avant le son */
  rate?: number
  /** Ce que vaut l'extrait, quand il vaut plus d'un point */
  worth?: number
}

/**
 * Écran de transition entre deux questions (en ligne) : annonce la question suivante
 * pendant le chargement du média et l'attente des autres joueurs.
 */
export default function MediaSyncOverlay({
  gameStep,
  mediaReady,
  questionNumber,
  totalQuestions,
  categoryLabel,
  categoryIcon,
  readyStatus,
  variant,
  rate,
  worth,
}: MediaSyncOverlayProps) {
  const VariantIcon = variant ? VARIANT_ICONS[variant] : null
  const getMessage = () => {
    if (gameStep === 'loading' && !mediaReady) return 'Chargement de l’extrait…'
    if (gameStep === 'loading' && mediaReady) {
      if (!readyStatus || readyStatus.totalPlayers === 0) return 'En attente des autres joueurs…'
      return `En attente des autres joueurs… (${readyStatus.readyCount}/${readyStatus.totalPlayers} prêts)`
    }
    if (gameStep === 'ready') return 'Tous les joueurs sont prêts !'
    if (gameStep === 'starting') return 'Préparez-vous…'
    return 'Synchronisation…'
  }

  const showWaitingFor =
    gameStep === 'loading' && mediaReady && !!readyStatus && readyStatus.waitingFor.length > 0

  return (
    <div className={styles.overlay} data-testid="question-intro">
      <motion.div
        className={styles.content}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        {questionNumber !== undefined && (
          <p className={styles.questionNumber}>
            Question {questionNumber}
            {totalQuestions ? <span className={styles.total}> sur {totalQuestions}</span> : null}
          </p>
        )}
        {/* Au « go », le thème glisse d'ici jusqu'au-dessus du cadran (StageLabels) */}
        {categoryLabel && (
          <motion.p
            layoutId={THEME_LAYOUT_ID}
            className={`${styles.category} ${rate ? styles.categorySmall : ''}`}
            transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {categoryIcon && (
              <span className={styles.categoryIcon} aria-hidden="true">
                {categoryIcon}
              </span>
            )}
            {categoryLabel}
          </motion.p>
        )}
        {rate && VariantIcon && (
          <p className={styles.tempo} data-testid="round-variant">
            <VariantIcon aria-hidden="true" />
            <span>{tempoLabel(rate).name}</span>
            <span className={styles.tempoFactor}>{tempoLabel(rate).factor}</span>
          </p>
        )}
        {rate && worth && <p className={styles.worth}>{worth} points</p>}
        {!rate && variant && VariantIcon && (
          <p className={styles.variant} data-testid="round-variant">
            <VariantIcon size={18} aria-hidden="true" />
            {VARIANT_INFO[variant].name}
            <span className={styles.variantRule}>· {VARIANT_INFO[variant].rule}</span>
          </p>
        )}
        {!mediaReady && (
          <div className={gameStyles.loadingSpinner} style={{ margin: 'var(--spacing-sm) auto' }} />
        )}
        <p className={styles.message} role="status">
          {getMessage()}
        </p>
        {showWaitingFor && (
          <p className={styles.waitingFor} data-testid="waiting-for">
            En attente de : {readyStatus.waitingFor.join(', ')}
          </p>
        )}
      </motion.div>
    </div>
  )
}
