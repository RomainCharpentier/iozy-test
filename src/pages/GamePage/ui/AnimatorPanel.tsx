import styles from '@/pages/GamePage/ui/AnimatorPanel.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useRef } from 'react'
import { Eye, Pause, Play, SkipForward } from 'lucide-react'
import type { AnimatorAnswer } from '@/pages/GamePage/useRoomControl'
import { fieldLabel } from '@/lib/questionFields'

/**
 * L'hôte qui anime (DR-10) : il ne joue pas, il voit la réponse (lui seul), et pilote la
 * manche — pause, révéler tout de suite, extrait suivant. Pas de lecteur : le son est
 * sur l'écran du salon ou sur les appareils des joueurs.
 */
export default function AnimatorPanel({
  questionIndex,
  totalQuestions,
  timeRemaining,
  isRevealPhase,
  waitingForGo,
  answer,
  revealedAnswer,
  foundCount,
  playerCount,
  paused,
  onPause,
  onResume,
  onReveal,
  onNext,
  onReady,
  onStart,
}: {
  questionIndex: number
  totalQuestions: number
  timeRemaining: number
  isRevealPhase: boolean
  waitingForGo: boolean
  answer: AnimatorAnswer | null
  revealedAnswer?: string
  foundCount: number
  playerCount: number
  paused: boolean
  onPause: () => void
  onResume: () => void
  onReveal: () => void
  onNext: () => void
  onReady: () => void
  onStart: () => void
}) {
  // Sans lecteur, l'animateur est prêt tout de suite et son chrono part au « go »
  useEffect(() => {
    onReady()
  }, [questionIndex, onReady])
  const startedRef = useRef(-1)
  useEffect(() => {
    if (waitingForGo || isRevealPhase || startedRef.current === questionIndex) return
    startedRef.current = questionIndex
    onStart()
  }, [waitingForGo, isRevealPhase, questionIndex, onStart])

  const current = answer?.questionIndex === questionIndex ? answer : null
  const shown = current?.answer ?? revealedAnswer
  const otherFields = Object.entries(current?.fields ?? {})

  return (
    <section className={styles.panel} aria-labelledby="animator-title">
      <p className={styles.kicker}>
        Tu animes · extrait {questionIndex + 1} sur {totalQuestions}
      </p>
      <h2 id="animator-title" className={styles.answer}>
        {shown ?? 'La réponse arrive avec l’extrait…'}
      </h2>
      {current?.aliases && current.aliases.length > 0 && (
        <p className={styles.aliases}>Aussi accepté : {current.aliases.join(' · ')}</p>
      )}
      {otherFields.length > 0 && (
        <ul className={styles.fields}>
          {otherFields.map(([key, value]) => (
            <li key={key}>
              {fieldLabel(key)} : <strong>{value}</strong>
              {current?.guess?.includes(key) ? ' (à deviner)' : ''}
            </li>
          ))}
        </ul>
      )}

      <p className={styles.status} role="status">
        {waitingForGo
          ? 'Les joueurs chargent l’extrait…'
          : isRevealPhase
            ? `Révélation · ${Math.ceil(timeRemaining)} s`
            : `${Math.ceil(timeRemaining)} s · ${foundCount} sur ${playerCount} ont trouvé`}
      </p>

      <div className={styles.actions}>
        {paused ? (
          <button type="button" className={`${ds.btn} ${ds.btnPrimary}`} onClick={onResume}>
            <Play size={16} aria-hidden="true" />
            Reprendre
          </button>
        ) : (
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={onPause}>
            <Pause size={16} aria-hidden="true" />
            Pause
          </button>
        )}
        {!isRevealPhase ? (
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={onReveal}
            disabled={paused || waitingForGo}
          >
            <Eye size={16} aria-hidden="true" />
            Révéler
          </button>
        ) : (
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            onClick={onNext}
            disabled={paused}
          >
            <SkipForward size={16} aria-hidden="true" />
            Extrait suivant
          </button>
        )}
      </div>
    </section>
  )
}
