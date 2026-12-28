import styles from '@/pages/GamePage/ui/AnimatorPanel.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useRef, useState } from 'react'
import { Check, Eye, EyeOff, Pause, Play, SkipForward } from 'lucide-react'
import type { AnimatorAnswer } from '@/pages/GamePage/useRoomControl'
import type { Player } from '@/lib/game/types'
import Lives from '@/components/common/Lives'
import { fieldLabel } from '@/lib/questionFields'

/**
 * L'hôte qui anime (DR-10) : il ne joue pas, il voit la réponse (lui seul, et cachée tant
 * qu'il ne la demande pas : son écran peut être projeté, UX-3), qui a trouvé, et pilote la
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
  players,
  foundIds,
  answeredIds,
  validated = false,
  paused,
  choosing,
  onPause,
  onResume,
  onReveal,
  onNext,
  onReady,
  onStart,
}: {
  questionIndex: number
  /** Absent en « Survie » */
  totalQuestions?: number
  timeRemaining: number
  isRevealPhase: boolean
  waitingForGo: boolean
  answer: AnimatorAnswer | null
  revealedAnswer?: string
  /** Les joueurs classés (sans l'animateur) */
  players: Player[]
  /** Qui a trouvé l'extrait en cours */
  foundIds: string[]
  /** Classique : qui a répondu, faute de savoir qui a trouvé avant la révélation */
  answeredIds?: string[]
  /** Le serveur a jugé l'extrait : avant, personne n'a encore raté */
  validated?: boolean
  paused: boolean
  /** « Le dernier choisit » : le nom de qui choisit le prochain thème */
  choosing?: string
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
  // Réponse cachée à chaque extrait, jusqu'à « Voir la réponse » ou la révélation
  const [peekedIndex, setPeekedIndex] = useState<number | null>(null)
  const visible = isRevealPhase || peekedIndex === questionIndex
  const found = new Set(foundIds)
  const answered = new Set(answeredIds)
  const doneIds = answeredIds ? answered : found
  const doneCount = players.filter((p) => doneIds.has(p.id)).length

  return (
    <section className={styles.panel} aria-labelledby="animator-title">
      <h2 id="animator-title" className={styles.kicker}>
        Tu animes · extrait {questionIndex + 1}
        {totalQuestions !== undefined && ` sur ${totalQuestions}`}
      </h2>
      {!shown ? (
        <p className={styles.answer}>La réponse arrive avec l’extrait…</p>
      ) : visible ? (
        <p className={styles.answer}>{shown}</p>
      ) : (
        <p className={styles.answerHidden}>Réponse cachée</p>
      )}
      {shown && !isRevealPhase && (
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary}`}
          aria-pressed={visible}
          onClick={() => setPeekedIndex(visible ? null : questionIndex)}
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          {visible ? 'Cacher la réponse' : 'Voir la réponse'}
        </button>
      )}
      {visible && current?.aliases && current.aliases.length > 0 && (
        <p className={styles.aliases}>Aussi accepté : {current.aliases.join(' · ')}</p>
      )}
      {visible && otherFields.length > 0 && (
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
        {choosing
          ? `${choosing} choisit le thème`
          : waitingForGo
            ? 'Les joueurs chargent l’extrait…'
            : isRevealPhase
              ? `Révélation · ${Math.ceil(timeRemaining)} s`
              : `${Math.ceil(timeRemaining)} s · ${doneCount} sur ${players.length} ${doneCount > 1 ? 'ont' : 'a'} ${answeredIds ? 'répondu' : 'trouvé'}`}
      </p>
      {players.length > 0 && (
        <ul className={styles.players} aria-label="Les joueurs">
          {players.map((player) => (
            <li key={player.id} data-found={found.has(player.id) ? 'true' : undefined}>
              <span className={styles.playerName}>{player.name}</span>
              {typeof player.lives === 'number' && <Lives lives={player.lives} />}
              <span className={styles.playerState}>
                {found.has(player.id) ? (
                  <>
                    <Check size={14} aria-hidden="true" />a trouvé
                  </>
                ) : (
                  (validated && 'raté') ||
                  (answered.has(player.id) ? 'a répondu' : 'cherche encore')
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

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
            disabled={paused || !!choosing}
          >
            <SkipForward size={16} aria-hidden="true" />
            Extrait suivant
          </button>
        )}
      </div>
    </section>
  )
}
