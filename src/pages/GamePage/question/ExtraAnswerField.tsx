import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { useEffect, useRef, useState } from 'react'
import { useAnswerAutoSend } from '@/pages/GamePage/question/useAnswerAutoSend'

interface ExtraAnswerFieldProps {
  fieldKey: string
  label: string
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
  active,
  isReveal,
  delayMs,
  send,
  registerFlush,
  isCorrect,
  ackPending = false,
}: ExtraAnswerFieldProps) {
  const [value, setValue] = useState('')
  const autoSend = useAnswerAutoSend({
    active,
    delayMs,
    send: (answer) => send(fieldKey, answer),
  })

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
  const result = !isReveal || !hasAnswer ? '' : isCorrect ? styles.inputCorrect : styles.inputIncorrect

  return (
    <div className={`${styles.inputWrapper} ${styles.inputWrapperExtra}`}>
      <span className={styles.fieldLabel}>{label}</span>
      <input
        type="text"
        className={`${styles.input} ${styles.inputLabelled} ${isReveal ? styles.inputDisabled : ''} ${result} ${!isReveal && status !== 'empty' ? styles.inputWithStatus : ''}`}
        value={value}
        maxLength={200}
        placeholder={isReveal ? 'Pas de réponse' : label}
        aria-label={label}
        autoComplete="off"
        readOnly={isReveal}
        aria-disabled={isReveal || undefined}
        onChange={(e) => {
          if (isReveal) return
          setValue(e.target.value)
          autoSend.update(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !isReveal) {
            e.preventDefault()
            autoSend.submit(value)
          }
        }}
      />
      {!isReveal && status === 'saved' && (
        <span className={styles.checkIcon} aria-hidden="true" title="Réponse enregistrée">
          ✓
        </span>
      )}
      {!isReveal && status === 'pending' && (
        <span
          className={`${styles.checkIcon} ${styles.checkIconPending}`}
          aria-hidden="true"
          title="Enregistrement de la réponse…"
        >
          …
        </span>
      )}
    </div>
  )
}
