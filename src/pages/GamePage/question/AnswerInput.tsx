import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { useState, useEffect, useId } from 'react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { CornerDownLeft } from 'lucide-react'
import type { Player } from '@/lib/game/types'
import SkipVoteButton from '@/pages/GamePage/question/SkipVoteButton'
import { formatFoundAt } from '@/lib/game/rules'
import SuggestionList, { useSuggestionList } from '@/pages/GamePage/question/SuggestionList'
import AttemptsBadge from '@/pages/GamePage/question/AttemptsBadge'
import type { TargetState } from '@/pages/GamePage/useSpeedRound'

/**
 * État d'enregistrement de la réponse (envoi automatique, voir useAnswerAutoSend) :
 * - empty : champ vide, rien d'enregistré ;
 * - pending : la saisie affichée n'est pas encore enregistrée (délai ou envoi en cours) ;
 * - saved : le contenu du champ est la réponse enregistrée (toujours modifiable).
 */
export type AnswerSaveStatus = 'empty' | 'pending' | 'saved'

interface AnswerInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (value?: string) => void
  /** Champ figé (reveal) : rendu en lecture seule pour garder le focus clavier */
  disabled: boolean
  placeholder?: string
  inputRef?: (el: HTMLInputElement | null) => void
  saveStatus?: AnswerSaveStatus
  suggestionPool?: string[] // Réponses possibles (sans lien avec la question en cours)
  isReveal?: boolean // Indique si on est en phase reveal
  isCorrect?: boolean | undefined // Indique si la réponse est correcte (pour le feedback visuel, uniquement pendant le reveal)
  label?: string // Libellé du champ principal quand la barre en porte plusieurs (« Titre »)
  extra?: ReactNode // Champs supplémentaires (artiste…), à la suite du champ principal
  onSkipVote?: () => void
  skipVotes?: Set<string>
  players?: Player[]
  isGameEnded?: boolean
  isMediaReady?: boolean
  waitingForGo?: boolean
  /** Règle « rapidité » (A-01) : essais du titre, jugement en cours, secousse d'un essai raté */
  attempts?: { target: TargetState; pending: boolean; shakeKey?: number; early?: boolean }
  /** Manche spéciale (classique) : ce que vaut la réponse maintenant, figé une fois gardée */
  worth?: number
  /** Libellé du vote à la révélation quand la majorité suffit (A-05) */
  skipNeeded?: number
  /** Avant « Suivant » : le drapeau d'un éditeur */
  flag?: ReactNode
  /** La correction d'un extrait signalé, à la place des champs */
  fix?: ReactNode
}

type StatusTone = 'info' | 'pending' | 'miss' | 'found' | 'out' | 'saved'

const essais = (n: number) => `${n} essai${n > 1 ? 's' : ''}`

/**
 * La ligne sous le champ pendant la devinette : comment répondre, ce que l'essai a donné,
 * et ce qui se passe ensuite. Lue par les lecteurs d'écran à chaque changement.
 */
export function guessStatus({
  attempts,
  saveStatus,
  missed,
  listOpen,
}: {
  attempts?: AnswerInputProps['attempts']
  saveStatus: AnswerSaveStatus
  missed: boolean
  listOpen: boolean
}): { tone: StatusTone; text: string } {
  const locked = !!attempts && (attempts.target.found || attempts.target.attemptsLeft <= 0)
  if (listOpen && !locked) {
    return { tone: 'info', text: '' }
  }
  if (attempts) {
    const { target, pending } = attempts
    if (target.found) {
      const at = typeof target.atMs === 'number' ? ` en ${formatFoundAt(target.atMs)}` : ''
      // Les points ne comptent au score qu'à la révélation (P2-9)
      const pts = typeof target.points === 'number' ? ` · +${target.points} à la révélation` : ''
      return { tone: 'found', text: `Trouvé${at}${pts}` }
    }
    if (pending) return { tone: 'pending', text: 'On vérifie…' }
    if (attempts.early) {
      return {
        tone: 'miss',
        text: 'Trop tôt',
      }
    }
    const left = target.attemptsLeft
    if (left <= 0) {
      return { tone: 'out', text: 'Plus d’essai' }
    }
    if (missed) return { tone: 'miss', text: `Pas ça. Encore ${essais(left)}.` }
    return { tone: 'info', text: `Entrée pour proposer · ${essais(left)}` }
  }
  if (saveStatus === 'saved') {
    return { tone: 'saved', text: 'Réponse envoyée' }
  }
  if (saveStatus === 'pending') return { tone: 'pending', text: 'Enregistrement…' }
  return { tone: 'info', text: '' }
}

// Constante : un `[]` par défaut, neuf à chaque rendu, relancerait l'effet des suggestions
// sans fin (il remet la liste à zéro, ce qui refait un rendu)
const NO_SUGGESTIONS: string[] = []

export default function AnswerInput({
  value,
  onChange,
  onSubmit,
  disabled,
  placeholder = 'Ta réponse…',
  inputRef,
  saveStatus = 'empty',
  suggestionPool = NO_SUGGESTIONS,
  isReveal = false,
  isCorrect,
  label,
  extra,
  onSkipVote,
  skipVotes = new Set(),
  players = [],
  isGameEnded = false,
  isMediaReady = false,
  waitingForGo = false,
  attempts,
  worth,
  skipNeeded,
  flag,
  fix,
}: AnswerInputProps) {
  const hintId = useId()
  // Jamais de suggestions pendant le reveal
  const list = useSuggestionList({
    value,
    pool: suggestionPool,
    disabled: disabled || isReveal,
    onChange,
    onSubmit,
  })

  // Essai raté (règle « rapidité ») : le champ tremble, le texte reste sélectionné
  const [shaking, setShaking] = useState(false)
  const shakeKey = attempts?.shakeKey
  useEffect(() => {
    if (!shakeKey) return
    setShaking(true)
    const timeoutId = window.setTimeout(() => setShaking(false), 400)
    return () => window.clearTimeout(timeoutId)
  }, [shakeKey])

  // Règle « rapidité » : trouvé, plus d'essai, dernier essai raté
  const found = !isReveal && !!attempts?.target.found
  // Trouvé : la réponse laisse place à « Trouvé ✓ » au bout d'une seconde, pour un écran
  // projeté (UX-3) ; la ligne d'état dit la même chose aux lecteurs d'écran
  const [foundMasked, setFoundMasked] = useState(false)
  useEffect(() => {
    if (!found) {
      setFoundMasked(false)
      return
    }
    const timeoutId = window.setTimeout(() => setFoundMasked(true), 1000)
    return () => window.clearTimeout(timeoutId)
  }, [found])
  const out = !isReveal && !!attempts && !attempts.target.found && attempts.target.attemptsLeft <= 0
  const missed = !!attempts?.shakeKey && !attempts.target.found
  const status = guessStatus({ attempts, saveStatus, missed, listOpen: list.isOpen })
  // « Proposer » (règle rapidité) : visible tant qu'on peut encore essayer
  const showPropose = !!attempts && !isReveal && !found && !out
  const hasAnswer = value.trim().length > 0

  // Animation pour le reveal - on garde les ombres dans le CSS et on anime seulement les propriétés supportées
  const revealAnimation = isReveal
    ? {
        transition: {
          duration: 0.3,
          ease: 'easeOut' as const,
        },
      }
    : {}

  return (
    <div className={styles.answerInputWrapper}>
      <motion.div
        className={`${styles.answerActions} ${extra ? styles.answerActionsMulti : ''} ${isReveal ? styles.answerActionsReveal : ''} ${isReveal && hasAnswer && isCorrect === true ? styles.answerActionsCorrect : ''} ${isReveal && hasAnswer && isCorrect === false ? styles.answerActionsIncorrect : ''} ${found ? styles.answerActionsFound : ''} ${out ? styles.answerActionsOut : ''} ${shaking ? `${styles.answerActionsMiss} ${styles.inputShake}` : ''} ${fix ? styles.answerActionsFixing : ''}`}
        {...revealAnimation}
      >
        <div className={styles.inputWrapper}>
          {label && <span className={styles.fieldLabel}>{label}</span>}
          <input
            ref={inputRef}
            type="text"
            {...list.inputProps}
            // Au reveal, « Pas de réponse » est déjà le titre du résultat
            placeholder={isReveal ? '' : placeholder}
            value={found && foundMasked ? 'Trouvé ✓' : value}
            onChange={(e) => {
              const newValue = e.target.value
              if (newValue.length <= 200) {
                onChange(newValue)
              }
            }}
            // Figé au reveal : lecture seule plutôt que disabled, pour que le focus
            // clavier reste sur le champ (un champ désactivé le perd au profit de <body>)
            readOnly={disabled}
            aria-disabled={disabled || undefined}
            maxLength={200}
            className={`${styles.input} ${worth !== undefined && !isReveal ? styles.inputWithWorth : ''} ${label ? styles.inputLabelled : ''} ${disabled ? styles.inputDisabled : ''} ${isReveal && hasAnswer && isCorrect === true ? styles.inputCorrect : ''} ${isReveal && hasAnswer && isCorrect === false ? styles.inputIncorrect : ''} ${!isReveal && !attempts && saveStatus !== 'empty' ? styles.inputWithStatus : ''} ${!isReveal && attempts ? styles.inputWithAttempts : ''} ${!isReveal && attempts?.target.found ? styles.inputFound : ''}`}
            aria-label={label ?? 'Ta réponse'}
            aria-describedby={hintId}
          />
          {/* Au reveal, le résultat est lu avec le champ ; pendant la devinette, la ligne
                  d'état visible sous le champ porte cet identifiant */}
          {isReveal && (
            <span id={hintId} className={styles.visuallyHidden}>
              {isCorrect === true
                ? 'Réponse correcte.'
                : isCorrect === false
                  ? 'Réponse incorrecte.'
                  : ''}
            </span>
          )}
          {!isReveal && attempts && (
            <AttemptsBadge target={attempts.target} pending={attempts.pending} />
          )}
          {!isReveal && !attempts && worth !== undefined && (
            <span
              className={`${styles.worth} ${saveStatus === 'saved' ? styles.worthKept : ''}`}
              data-testid="answer-worth"
            >
              {worth} pt{worth > 1 ? 's' : ''}
            </span>
          )}
          {!isReveal && !attempts && saveStatus === 'saved' && (
            <span
              className={styles.checkIcon}
              title="Réponse enregistrée"
              aria-hidden="true"
              data-testid="answer-status-saved"
            >
              ✓{worth === undefined && <span className={styles.checkText}>Envoyée</span>}
            </span>
          )}
          {!isReveal && !attempts && saveStatus === 'pending' && (
            <span
              className={`${styles.checkIcon} ${styles.checkIconPending}`}
              title="Enregistrement de la réponse…"
              aria-hidden="true"
              data-testid="answer-status-pending"
            >
              …
            </span>
          )}
        </div>
        {extra}
        {fix}
        {showPropose && (
          <button
            type="button"
            className={styles.proposeBtn}
            onClick={() => {
              list.close(value)
              onSubmit()
            }}
            // Le focus reste dans le champ : on retape tout de suite après un raté
            onMouseDown={(e) => e.preventDefault()}
            disabled={disabled || !hasAnswer || attempts?.pending}
            data-testid="propose-button"
          >
            <CornerDownLeft size={16} aria-hidden="true" />
            <span className={styles.proposeLabel}>Proposer</span>
            <span className={styles.visuallyHidden}>ma réponse</span>
          </button>
        )}
        {flag}
        {onSkipVote && (
          <SkipVoteButton
            onVote={() => {
              list.close(value)
              onSkipVote()
            }}
            skipVotes={skipVotes}
            players={players}
            isReveal={isReveal}
            isGameEnded={isGameEnded}
            ready={isMediaReady && !waitingForGo}
            needed={skipNeeded}
          />
        )}
        <SuggestionList list={list} />
      </motion.div>
      {!isReveal && (
        <p
          id={hintId}
          className={
            attempts ? `${styles.status} ${styles[`status_${status.tone}`]}` : styles.statusQuiet
          }
          aria-live="polite"
          data-testid="answer-status"
          data-tone={status.tone}
        >
          {status.text}
        </p>
      )}
      {/* Sa place reste à la révélation : sans elle, tout l'écran descendait d'une ligne */}
      {isReveal && attempts && <p className={styles.status} aria-hidden="true" />}
    </div>
  )
}
