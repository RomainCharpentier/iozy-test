import styles from '@/pages/GamePage/question/AnswerInput.module.scss'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useAnswerAutoSend } from '@/pages/GamePage/question/useAnswerAutoSend'
import SuggestionList, { useSuggestionList } from '@/pages/GamePage/question/SuggestionList'
import AttemptsBadge from '@/pages/GamePage/question/AttemptsBadge'
import { normalizeAnswer } from '@/utils/answerNormalization'
import type { FieldVerdict } from '@/types'
import type { TargetState } from '@/pages/GamePage/useSpeedRound'

interface ExtraAnswerFieldProps {
  fieldKey: string
  label: string
  /** Ce que la frappe propose (les artistes des thèmes joués) */
  suggestionPool: string[]
  /** Combien de cases : une par artiste d'un duo */
  count?: number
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
  /** Au reveal : ce que le serveur en dit (0.5 : un artiste sur les deux), et la bonne réponse */
  verdict?: FieldVerdict
  correct?: string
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

/** Une case : son texte, ses suggestions. Un duo en a une par artiste */
function FieldBox({
  label,
  value,
  pool,
  locked,
  className,
  inputClassName,
  placeholder,
  onChange,
  onSubmit,
  children,
}: {
  label: string
  value: string
  pool: string[]
  locked: boolean
  className: string
  inputClassName: string
  placeholder: string
  onChange: (value: string) => void
  onSubmit: (value?: string) => void
  children: ReactNode
}) {
  const list = useSuggestionList({ value, pool, disabled: locked, onChange, onSubmit })
  return (
    <div className={`${styles.inputWrapper} ${styles.inputWrapperExtra} ${className}`}>
      <span className={styles.fieldLabel}>{label}</span>
      <input
        type="text"
        className={`${styles.input} ${styles.inputLabelled} ${inputClassName}`}
        value={value}
        maxLength={200}
        placeholder={placeholder}
        aria-label={label}
        {...list.inputProps}
        readOnly={locked}
        aria-disabled={locked || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {children}
      <SuggestionList list={list} />
    </div>
  )
}

const SEPARATOR = ' × '

/**
 * Un champ supplémentaire de la barre de réponse (artiste, chanson…) : mêmes règles que le
 * champ principal (envoi automatique, modifiable jusqu'au reveal, aucun retour avant le
 * reveal), avec son propre envoi. Les artistes d'un duo ont chacun leur case, dans n'importe
 * quel ordre, et partent ensemble. Une question à deviner = un composant, remonté à chaque
 * question avec la carte.
 */
export default function ExtraAnswerField({
  fieldKey,
  label,
  suggestionPool,
  count = 1,
  restored,
  active,
  isReveal,
  delayMs,
  send,
  registerFlush,
  verdict,
  correct,
  ackPending = false,
  guess,
}: ExtraAnswerFieldProps) {
  const [values, setValues] = useState<string[]>(() => Array(count).fill(''))
  const rootRef = useRef<HTMLDivElement>(null)
  const autoSend = useAnswerAutoSend({
    active: active && !guess,
    delayMs,
    send: (answer) => send(fieldKey, answer),
  })

  const { submit } = autoSend
  useEffect(() => {
    if (!restored) return
    const names = count > 1 ? restored.split(SEPARATOR) : [restored]
    setValues(Array.from({ length: count }, (_, i) => names[i] ?? ''))
    submit(restored)
  }, [restored, submit, count])

  const flushRef = useRef(autoSend.flush)
  flushRef.current = autoSend.flush
  useEffect(() => {
    registerFlush(fieldKey, () => flushRef.current())
    return () => registerFlush(fieldKey, null)
  }, [fieldKey, registerFlush])

  const join = (all: string[]) =>
    count > 1
      ? all
          .map((value) => value.trim())
          .filter(Boolean)
          .join(SEPARATOR)
      : all[0]
  const answer = join(values).trim()
  const saved = !autoSend.hasPending && autoSend.lastSent === answer && !ackPending
  // Règle « rapidité » : figé une fois trouvé ou sans essai
  const locked = isReveal || (!!guess && (guess.target.found || guess.target.attemptsLeft <= 0))

  const withValue = (index: number, value: string) =>
    values.map((v, i) => (i === index ? value : v))
  const change = (index: number, value: string) => {
    if (locked) return
    const next = withValue(index, value)
    setValues(next)
    guess?.onDraft?.(fieldKey, join(next))
    if (!guess) autoSend.update(join(next))
  }
  const submitBox = (index: number, picked = values[index]) => {
    const next = join(withValue(index, picked))
    if (guess) guess.submit(fieldKey, next)
    else autoSend.submit(next)
    // Entrée passe à l'artiste qui manque
    const empty = values.findIndex((value, i) => i !== index && !value.trim())
    if (empty >= 0) rootRef.current?.querySelectorAll('input')[empty]?.focus()
  }

  /** Un seul de juste : c'est le seul écrit, ou celui qui est mot pour mot dans la réponse */
  const resultOf = (value: string) => {
    if (!isReveal || !value.trim()) return ''
    if (verdict !== 0.5) return verdict ? styles.inputCorrect : styles.inputIncorrect
    const names = (correct ?? '').split(SEPARATOR).map(normalizeAnswer)
    const right = (text: string) => names.includes(normalizeAnswer(text))
    if (values.filter((v) => v.trim()).length === 1 || right(value)) return styles.inputCorrect
    return values.some(right) ? styles.inputIncorrect : ''
  }

  const [shaking, setShaking] = useState(false)
  const shakeKey = guess?.shakeKey
  useEffect(() => {
    if (!shakeKey) return
    setShaking(true)
    const timeoutId = window.setTimeout(() => setShaking(false), 400)
    return () => window.clearTimeout(timeoutId)
  }, [shakeKey])

  return (
    <div className={styles.extra} ref={rootRef}>
      {values.map((value, index) => {
        const name = count > 1 ? `${label} ${index + 1}` : label
        const written = value.trim() !== ''
        return (
          <FieldBox
            key={index}
            label={name}
            value={value}
            pool={suggestionPool}
            locked={locked}
            className={count > 1 ? styles.inputWrapperHalf : ''}
            inputClassName={`${locked ? styles.inputDisabled : ''} ${resultOf(value)} ${!isReveal && !guess && written ? styles.inputWithStatus : ''} ${!isReveal && guess ? styles.inputWithAttempts : ''} ${!isReveal && guess?.target.found ? styles.inputFound : ''} ${shaking ? styles.inputShake : ''}`}
            placeholder={isReveal ? 'Pas de réponse' : name}
            onChange={(next) => change(index, next)}
            onSubmit={(picked) => submitBox(index, picked)}
          >
            {!isReveal && guess && index === count - 1 && (
              <AttemptsBadge target={guess.target} pending={guess.pending} />
            )}
            {!isReveal && !guess && written && (
              <span
                className={`${styles.checkIcon} ${saved ? '' : styles.checkIconPending}`}
                aria-hidden="true"
                title={saved ? 'Réponse enregistrée' : 'Enregistrement de la réponse…'}
              >
                {saved ? '✓' : '…'}
              </span>
            )}
          </FieldBox>
        )
      })}
    </div>
  )
}
