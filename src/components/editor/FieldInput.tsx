import editor from '@/components/editor/Editor.module.scss'
import styles from '@/components/editor/QuestionFieldsEditor.module.scss'
import { useId, useState } from 'react'
import { FIELD_VALUE_MAX } from '@/lib/questionFields'
import { normalizeAnswer } from '@/utils/answerNormalization'

/** Valeurs déjà présentes dans la banque pour une clé, avec leur nombre de questions */
export type KnownFieldValues = Record<string, Array<{ value: string; count: number }>>

interface FieldInputProps {
  id?: string
  label: string
  placeholder?: string
  value: string
  known: KnownFieldValues[string]
  onChange: (value: string) => void
  /** Champ à étiquettes : la valeur est finie (Entrée, suggestion choisie, champ quitté) */
  onCommit?: (value: string) => void
  /** Retour arrière dans le champ vide */
  onBack?: () => void
}

/** Champ texte avec les valeurs déjà connues de la banque en suggestions */
export default function FieldInput({
  id,
  label,
  placeholder,
  value,
  known,
  onChange,
  onCommit,
  onBack,
}: FieldInputProps) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const term = normalizeAnswer(value)
  const matches = term
    ? known.filter((k) => normalizeAnswer(k.value).includes(term) && k.value !== value).slice(0, 5)
    : []
  const showNew = known.length > 0 && term !== '' && !known.some((k) => k.value === value)
  // Étiquettes : « squee » puis Entrée donne « Squeezie », comme en partie ; un nom déjà entier reste
  const whole = known.some((k) => normalizeAnswer(k.value) === term)
  const current =
    active < 0 && onCommit && !whole
      ? matches.findIndex((k) => normalizeAnswer(k.value).startsWith(term))
      : active
  const visible = open && (matches.length > 0 || showNew)

  const pick = (picked: string) => {
    ;(onCommit ?? onChange)(picked)
    setOpen(false)
    setActive(-1)
  }

  return (
    <div>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && current >= 0 ? `${listId}-${current}` : undefined}
        className={editor.input}
        value={value}
        maxLength={FIELD_VALUE_MAX}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false)
          if (value.trim()) onCommit?.(value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Backspace' && !value && onBack) {
            e.preventDefault()
            onBack()
          }
          if (e.key === 'Enter' && onCommit && value.trim() && !(visible && matches[current])) {
            e.preventDefault()
            pick(value)
            return
          }
          if (!visible) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((current + 1) % Math.max(matches.length, 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive(current <= 0 ? matches.length - 1 : current - 1)
          } else if (e.key === 'Enter' && current >= 0 && matches[current]) {
            e.preventDefault()
            pick(matches[current].value)
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {visible && (
        <ul className={styles.list} role="listbox" id={listId} aria-label={`${label} connus`}>
          {matches.map((match, index) => (
            <li key={match.value} role="presentation">
              <button
                type="button"
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === current}
                className={`${styles.option} ${index === current ? styles.optionActive : ''}`}
                // mousedown : le clic arrive avant que le champ perde le focus
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(match.value)
                }}
              >
                <span>{match.value}</span>
                <span className={styles.optionCount}>
                  {match.count} question{match.count > 1 ? 's' : ''}
                </span>
              </button>
            </li>
          ))}
          {showNew && (
            <li role="presentation">
              <button
                type="button"
                className={`${styles.option} ${styles.optionNew}`}
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(value.trim())
                }}
              >
                + Nouveau : « {value.trim()} »
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
