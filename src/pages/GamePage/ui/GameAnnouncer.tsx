import { formatScore, formatPoints } from '@/lib/game/rules'
import gameStyles from '@/pages/GamePage/Game.module.scss'
import { useEffect, useRef, useState } from 'react'
import { rankLabel } from '@/lib/game/podium'

export type PlayerResult = 'correct' | 'incorrect' | 'none'

/** Seuil du chrono critique annoncé (une fois par question) */
export const CRITICAL_TIME_SECONDS = 5

interface GameAnnouncerProps {
  /** Identifie la question (partie + index) : chaque annonce part au plus une fois par question */
  questionKey: string
  questionNumber: number
  /** Absent en « Survie » */
  totalQuestions?: number
  isReveal: boolean
  timeRemaining: number
  /** Bonne réponse, connue seulement au reveal */
  correctAnswer?: string
  result: PlayerResult
  /** Absent pour l'hôte qui anime */
  score?: number
  /** « Survie » : les vies restantes, dites à la place du score */
  lives?: number
  /** Rang final du joueur (1 = premier) ; absent : pas classé (animateur) */
  rank?: number
  isGameEnded: boolean
}

const RESULT_TEXT: Record<PlayerResult, string> = {
  correct: 'Ta réponse est juste.',
  incorrect: 'Ta réponse est fausse.',
  none: 'Tu n’as pas répondu.',
}

/**
 * Région aria-live (polie) pour les changements importants de l'écran de jeu : nouvelle
 * question, chrono critique, reveal (bonne réponse, résultat du joueur, score) et fin de
 * partie. Rien n'est annoncé pendant la frappe ; le résultat n'existe qu'au reveal.
 */
export default function GameAnnouncer({
  questionKey,
  questionNumber,
  totalQuestions,
  isReveal,
  timeRemaining,
  correctAnswer,
  result,
  score,
  lives,
  rank,
  isGameEnded,
}: GameAnnouncerProps) {
  const [message, setMessage] = useState('')
  const announcedRef = useRef<Set<string>>(new Set())

  const announce = (key: string, text: string) => {
    if (announcedRef.current.has(key)) return
    announcedRef.current.add(key)
    setMessage(text)
  }

  useEffect(() => {
    if (isGameEnded) return
    announce(
      `question-${questionKey}`,
      totalQuestions === undefined
        ? `Extrait ${questionNumber}.`
        : `Extrait ${questionNumber} sur ${totalQuestions}.`
    )
  }, [questionKey, isGameEnded])

  useEffect(() => {
    if (isGameEnded || isReveal) return
    if (timeRemaining > 0 && timeRemaining <= CRITICAL_TIME_SECONDS) {
      announce(`critical-${questionKey}`, `Plus que ${CRITICAL_TIME_SECONDS} secondes.`)
    }
  }, [questionKey, isReveal, timeRemaining, isGameEnded])

  useEffect(() => {
    if (isGameEnded || !isReveal || !correctAnswer) return
    announce(
      `reveal-${questionKey}`,
      `Temps écoulé. La bonne réponse était : ${correctAnswer}.${score === undefined ? '' : ` ${RESULT_TEXT[result]} ${lives === undefined ? `Score : ${formatScore(score)}.` : `Vies : ${lives}.`}`}`
    )
  }, [questionKey, isReveal, correctAnswer, result, score, lives, isGameEnded])

  useEffect(() => {
    if (!isGameEnded) return
    const pts = formatPoints(score ?? 0)
    announce(
      `end-${questionKey}`,
      rank ? `Partie terminée. Tu finis ${rankLabel(rank)} avec ${pts}.` : 'Partie terminée.'
    )
  }, [isGameEnded, questionKey, score, rank])

  return (
    <div
      className={gameStyles.visuallyHidden}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="game-announcer"
    >
      {message}
    </div>
  )
}
