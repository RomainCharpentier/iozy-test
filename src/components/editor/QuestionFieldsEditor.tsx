import editor from '@/components/editor/Editor.module.scss'
import styles from '@/components/editor/QuestionFieldsEditor.module.scss'
import { useId, useState } from 'react'
import { Check } from 'lucide-react'
import {
  FIELD_DEFS,
  FIELD_VALUE_MAX,
  NUMBER_KEY,
  SONG_TYPES,
  TYPE_KEY,
  type FieldDef,
  type FieldKind,
} from '@/lib/questionFields'
import { normalizeAnswer } from '@/utils/answerNormalization'

/** Valeurs déjà présentes dans la banque pour une clé, avec leur nombre de questions */
export type KnownFieldValues = Record<string, Array<{ value: string; count: number }>>

interface QuestionFieldsEditorProps {
  kind: FieldKind
  /** Les champs à montrer, ceux du genre par défaut */
  defs?: FieldDef[]
  fields: Record<string, string>
  guess: string[]
  onChange: (fields: Record<string, string>, guess: string[]) => void
  known?: KnownFieldValues
}

interface FieldInputProps {
  def: FieldDef
  id: string
  value: string
  known: KnownFieldValues[string]
  onChange: (value: string) => void
}

/** Champ texte avec les valeurs déjà connues de la banque en suggestions */
function FieldInput({ def, id, value, known, onChange }: FieldInputProps) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const term = normalizeAnswer(value)
  const matches = term
    ? known.filter((k) => normalizeAnswer(k.value).includes(term) && k.value !== value).slice(0, 5)
    : []
  const showNew = term !== '' && !known.some((k) => k.value === value)
  const visible = open && (matches.length > 0 || showNew)

  const pick = (picked: string) => {
    onChange(picked)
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
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        className={editor.input}
        value={value}
        maxLength={FIELD_VALUE_MAX}
        placeholder={def.placeholder}
        autoComplete="off"
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!visible) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((i) => (i + 1) % Math.max(matches.length, 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => (i <= 0 ? matches.length - 1 : i - 1))
          } else if (e.key === 'Enter' && active >= 0 && matches[active]) {
            e.preventDefault()
            pick(matches[active].value)
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {visible && (
        <ul className={styles.list} role="listbox" id={listId} aria-label={`${def.label} connus`}>
          {matches.map((match, index) => (
            <li key={match.value} role="presentation">
              <button
                type="button"
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={`${styles.option} ${index === active ? styles.optionActive : ''}`}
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
                  setOpen(false)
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

/**
 * Les champs d'une question selon son genre, chacun avec « À deviner », puis le type de morceau
 * (animés). Un champ qui prend une première valeur est proposé « à deviner » quand le catalogue
 * le prévoit ; ensuite la personne garde la main.
 */
export default function QuestionFieldsEditor({
  kind,
  defs = FIELD_DEFS[kind],
  fields,
  guess,
  onChange,
  known = {},
}: QuestionFieldsEditorProps) {
  const id = useId()
  if (defs.length === 0) return null

  const setValue = (def: FieldDef, value: string) => {
    const next = { ...fields, [def.key]: value }
    const wasEmpty = !(fields[def.key] ?? '').trim()
    const nextGuess =
      wasEmpty && value.trim() && def.guessByDefault && !guess.includes(def.key)
        ? [...guess, def.key]
        : guess
    onChange(next, nextGuess)
  }

  const toggleGuess = (key: string) =>
    onChange(fields, guess.includes(key) ? guess.filter((k) => k !== key) : [...guess, key])

  return (
    <div className={styles.root} data-testid="question-fields">
      {defs.map((def) => {
        const on = guess.includes(def.key)
        return (
          <div className={`${editor.field} ${styles.row}`} data-key={def.key} key={def.key}>
            <label htmlFor={`${id}-${def.key}`} className={editor.label}>
              {def.label}
            </label>
            <div className={styles.control}>
              <FieldInput
                def={def}
                id={`${id}-${def.key}`}
                value={fields[def.key] ?? ''}
                known={known[def.key] ?? []}
                onChange={(value) => setValue(def, value)}
              />
              <button
                type="button"
                className={styles.toggle}
                aria-pressed={on}
                aria-label={`À deviner : ${def.label}`}
                onClick={() => toggleGuess(def.key)}
              >
                {on && <Check size={14} aria-hidden="true" />}À deviner
              </button>
            </div>
          </div>
        )
      })}

      {kind === 'anime' && (
        <div
          className={`${editor.field} ${styles.type}`}
          role="group"
          aria-labelledby={`${id}-type`}
        >
          <span id={`${id}-type`} className={editor.label}>
            Type de morceau
          </span>
          <div className={editor.chips}>
            {SONG_TYPES.map((type) => {
              const active = fields[TYPE_KEY] === type
              return (
                <button
                  key={type}
                  type="button"
                  className={editor.chip}
                  aria-pressed={active}
                  onClick={() => onChange({ ...fields, [TYPE_KEY]: active ? '' : type }, guess)}
                >
                  {type}
                </button>
              )
            })}
            <input
              type="text"
              inputMode="numeric"
              className={`${editor.input} ${styles.number}`}
              value={fields[NUMBER_KEY] ?? ''}
              maxLength={3}
              aria-label="Numéro"
              placeholder="N°"
              onChange={(e) =>
                onChange({ ...fields, [NUMBER_KEY]: e.target.value.replace(/\D/g, '') }, guess)
              }
            />
          </div>
        </div>
      )}
    </div>
  )
}
