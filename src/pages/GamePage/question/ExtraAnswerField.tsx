import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { useEffect, useRef, useState } from 'react'
import { useAnswerAutoSend } from '@/pages/GamePage/question/useAnswerAutoSend'
import SuggestionList, { useSuggestionList } from '@/pages/GamePage/question/SuggestionList'
import AttemptsBadge from '@/pages/GamePage/question/AttemptsBadge'
import { normalizeAnswer } from '@/utils/answerNormalization'
import type { TargetState } from '@/pages/GamePage/useSpeedRound'

interface ExtraAnswerFieldProps {
  fieldKey: string
  label: string
  /** Ce que la frappe propose (les artistes des thèmes joués) */
  suggestionPool: string[]
  /** Plusieurs artistes à trouver : la frappe propose aussi le suivant */
  several?: boolean
  /** Valeur rendue par le serveur après un rechargement en devinette */
  restored?: string
  /** Phase de devinette en cours : en dehors, le champ est figé et plus rien n'est envoyé */
  active: boolean
  isReveal: boolean
  /** Délai avant envoi ; 0 = à chaque modification (fin du chrono) */
  delayMs: number
  send: (key: string, value: string) => void
  /** Donne à la carte de quoi envoyer la saisie en attente avant un vote « Passer » */
  registerFlush: (key: string, flush: (() => void) | null) => void
  /** Au reveal : la réponse a-t-elle été jugée juste (undefined : pas de réponse) */
  isCorrect?: boolean
  /** Accusé du serveur en attente (voir QuestionCard) */
  ackPending?: boolean
  /** Règle « rapidité » (A-01) : Entrée envoie un essai jugé, plus d'envoi automatique */
  guess?: {
    target: TargetState
    pending: boolean
    submit: (key: string, value: string) => void
    /** Le texte du champ à chaque frappe, pour le proposer à la fin s'il n'a pas été envoyé */
    onDraft?: (key: string, value: string) => void
    shakeKey?: number
  }
}

/** « Lady Gaga, bru » : ce qui est déjà écrit, et le nom qu'on cherche. « Simon & gar » est un seul nom */
function splitNames(value: string, artists: string[]): [string, string] {
  const sure = value.match(/^(.*\S)\s*(?:,|×|\s(?:feat|ft)\.?\s)\s*(.*)$/i)
  if (sure) return [sure[1], sure[2]]
  const maybe = value.match(/^(.*\S)\s+(?:&|et|x)\s+(.*)$/i)
  const name = maybe && normalizeAnswer(maybe[1])
  return maybe && artists.some((artist) => normalizeAnswer(artist) === name)
    ? [maybe[1], maybe[2]]
    : ['', value]
}

/**
 * Un champ supplémentaire de la barre de réponse (artiste, chanson…) : mêmes règles que le
 * champ principal (envoi automatique, modifiable jusqu'au reveal, aucun retour avant le
 * reveal), avec son propre envoi. Une question à deviner = un composant, remonté à chaque
 * question avec la carte.
 */
export default function ExtraAnswerField({
  fieldKey,
  label,
  suggestionPool,
  restored,
  active,
  isReveal,
  delayMs,
  send,
  registerFlush,
  several = false,
  isCorrect,
  ackPending = false,
  guess,
}: ExtraAnswerFieldProps) {
  const [value, setValue] = useState('')
  const autoSend = useAnswerAutoSend({
    active: active && !guess,
    delayMs,
    send: (answer) => send(fieldKey, answer),
  })

  const { submit } = autoSend
  useEffect(() => {
    if (!restored) return
    setValue(restored)
    submit(restored)
  }, [restored, submit])

  const flushRef = useRef(autoSend.flush)
  flushRef.current = autoSend.flush
  useEffect(() => {
    registerFlush(fieldKey, () => flushRef.current())
    return () => registerFlush(fieldKey, null)
  }, [fieldKey, registerFlush])

  const trimmed = value.trim()
  const status =
    trimmed === ''
      ? 'empty'
      : autoSend.hasPending || autoSend.lastSent !== trimmed || ackPending
        ? 'pending'
        : 'saved'
  const hasAnswer = trimmed.length > 0
  const result =
    !isReveal || !hasAnswer ? '' : isCorrect ? styles.inputCorrect : styles.inputIncorrect
  // Règle « rapidité » : figé une fois trouvé ou sans essai
  const locked = isReveal || (!!guess && (guess.target.found || guess.target.attemptsLeft <= 0))

  const change = (next: string) => {
    if (locked) return
    setValue(next)
    guess?.onDraft?.(fieldKey, next)
    if (!guess) autoSend.update(next)
  }
  const [first, typed] = several ? splitNames(value, suggestionPool) : ['', value]
  const withFirst = (name: string) => (first ? `${first} × ${name}` : name)
  const list = useSuggestionList({
    value: typed,
    pool: suggestionPool,
    disabled: locked,
    onChange: (name) => change(withFirst(name)),
    onSubmit: (picked) => {
      const answer = picked === undefined ? value : withFirst(picked)
      if (guess) guess.submit(fieldKey, answer)
      else autoSend.submit(answer)
    },
  })

  const [shaking, setShaking] = useState(false)
  const shakeKey = guess?.shakeKey
  useEffect(() => {
    if (!shakeKey) return
    setShaking(true)
    const timeoutId = window.setTimeout(() => setShaking(false), 400)
    return () => window.clearTimeout(timeoutId)
  }, [shakeKey])

  return (
    <div className={`${styles.inputWrapper} ${styles.inputWrapperExtra}`}>
      <span className={styles.fieldLabel}>{label}</span>
      <input
        type="text"
        className={`${styles.input} ${styles.inputLabelled} ${locked ? styles.inputDisabled : ''} ${result} ${!isReveal && !guess && status !== 'empty' ? styles.inputWithStatus : ''} ${!isReveal && guess ? styles.inputWithAttempts : ''} ${!isReveal && guess?.target.found ? styles.inputFound : ''} ${shaking ? styles.inputShake : ''}`}
        value={value}
        maxLength={200}
        placeholder={isReveal ? 'Pas de réponse' : label}
        aria-label={label}
        {...list.inputProps}
        readOnly={locked}
        aria-disabled={locked || undefined}
        onChange={(e) => change(e.target.value)}
      />
      {!isReveal && guess && <AttemptsBadge target={guess.target} pending={guess.pending} />}
      {!isReveal && !guess && status === 'saved' && (
        <span className={styles.checkIcon} aria-hidden="true" title="Réponse enregistrée">
          ✓
        </span>
      )}
      {!isReveal && !guess && status === 'pending' && (
        <span
          className={`${styles.checkIcon} ${styles.checkIconPending}`}
          aria-hidden="true"
          title="Enregistrement de la réponse…"
        >
          …
        </span>
      )}
      <SuggestionList list={list} />
    </div>
  )
}
