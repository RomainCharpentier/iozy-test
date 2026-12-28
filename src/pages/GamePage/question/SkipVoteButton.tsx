import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { useEffect, useRef, useState } from 'react'
import { Check, SkipForward } from 'lucide-react'
import type { Player } from '@/lib/game/types'
import { getPlayerId } from '@/utils/playerId'
import { getSkipButtonState } from '@/pages/GamePage/question/skipButton'

interface SkipVoteButtonProps {
  onVote: () => void
  skipVotes: Set<string>
  players: Player[]
  isReveal: boolean
  isGameEnded: boolean
  /** L'extrait est parti */
  ready: boolean
  /** Voix suffisantes à la révélation quand la majorité suffit (A-05) */
  needed?: number
  className?: string
}

/** « Passer » pendant la devinette, « Suivant » à la révélation, au même endroit */
export default function SkipVoteButton({
  onVote,
  skipVotes,
  players,
  isReveal,
  isGameEnded,
  ready,
  needed,
  className = '',
}: SkipVoteButtonProps) {
  // Bouton « Passer » / « Suivant » : un vote (tous les joueurs connectés, ou la majorité)
  const playerId = getPlayerId() || ''
  const connectedIds = new Set(players.filter((p) => p.connected !== false).map((p) => p.id))
  const baseSkip = getSkipButtonState({
    isReveal,
    ready,
    hasVoted: skipVotes.has(playerId),
    // Seuls les votes des joueurs encore connectés comptent (un joueur parti ou
    // déconnecté reste dans skipVotes côté serveur mais ne fait plus partie du total)
    votes: [...skipVotes].filter((id) => connectedIds.has(id)).length,
    total: connectedIds.size,
    needed: isReveal ? needed : undefined,
  })
  // Le bouton « Passer » devient « Suivant » au même endroit dès le passage en reveal :
  // un double-clic impatient sur « Passer » (très courant en fin de chrono) peut donc
  // atterrir, sans que le joueur l'ait voulu, sur « Suivant » et sauter la révélation
  // avant même qu'il l'ait lue. On verrouille brièvement « Suivant » à l'entrée du reveal.
  // Initialisé à isReveal (pas à false) : un montage qui démarre déjà en reveal
  // (rejoint en cours de partie, remontage) ne doit pas déclencher le verrou, qui ne
  // protège que contre une vraie transition guess → reveal pendant que le joueur regarde.
  const wasRevealRef = useRef(isReveal)
  const [revealJustStarted, setRevealJustStarted] = useState(false)
  useEffect(() => {
    if (isReveal && !wasRevealRef.current) {
      setRevealJustStarted(true)
      const timeoutId = window.setTimeout(() => setRevealJustStarted(false), 700)
      wasRevealRef.current = isReveal
      return () => window.clearTimeout(timeoutId)
    }
    wasRevealRef.current = isReveal
  }, [isReveal])
  const skip = {
    ...baseSkip,
    disabled: baseSkip.disabled || (isReveal && revealJustStarted),
    title: isReveal && revealJustStarted ? 'La réponse vient de s’afficher…' : baseSkip.title,
  }
  if (isGameEnded) return null

  return (
    <button
      type="button"
      className={`${styles.skipBtn} ${skip.disabled ? styles.skipBtnDisabled : ''} ${className}`}
      onClick={onVote}
      disabled={skip.disabled}
      title={skip.title}
      aria-label={`${skip.label} (${skip.title})`}
      data-testid="skip-button"
    >
      <span className={styles.skipIcon} aria-hidden="true">
        {skip.icon === '✓' ? <Check size={16} /> : <SkipForward size={16} />}
      </span>
      <span className={styles.skipLabel}>{skip.label}</span>
      <span className={styles.skipShortLabel} aria-hidden="true">
        {skip.shortLabel}
      </span>
    </button>
  )
}
