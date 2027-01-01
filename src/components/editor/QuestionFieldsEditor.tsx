import editor from '@/components/editor/Editor.module.scss'
import styles from '@/components/editor/QuestionFieldsEditor.module.scss'
import { useId } from 'react'
import ArtistInput from '@/components/editor/ArtistInput'
import FieldInput, { type KnownFieldValues } from '@/components/editor/FieldInput'
import {
  FIELD_DEFS,
  NUMBER_KEY,
  SONG_TYPES,
  TYPE_KEY,
  type FieldDef,
  type FieldKind,
} from '@/lib/questionFields'

interface QuestionFieldsEditorProps {
  kind: FieldKind
  /** Les champs à montrer, ceux du genre par défaut */
  defs?: FieldDef[]
  fields: Record<string, string>
  onChange: (fields: Record<string, string>) => void
  known?: KnownFieldValues
  marks?: Record<string, string>
  /** Le type et le numéro du morceau, qu'un anime seul a */
  typed?: boolean
}

/** Les champs d'une question selon son genre, puis le type de morceau (animés). */
export default function QuestionFieldsEditor({
  kind,
  defs = FIELD_DEFS[kind],
  fields,
  onChange,
  known = {},
  marks = {},
  typed = kind === 'anime',
}: QuestionFieldsEditorProps) {
  const id = useId()
  if (defs.length === 0) return null

  return (
    <div className={styles.root} data-testid="question-fields">
      {defs.map((def) => {
        const Input = def.key === 'artist' ? ArtistInput : FieldInput
        return (
          <div
            className={`${editor.field} ${styles.row}`}
            data-key={def.key}
            data-mark={marks[def.key]}
            key={def.key}
          >
            <label htmlFor={`${id}-${def.key}`} className={editor.label}>
              {def.label}
            </label>
            <div className={styles.control}>
              <Input
                id={`${id}-${def.key}`}
                label={def.label}
                placeholder={def.placeholder}
                value={fields[def.key] ?? ''}
                known={known[def.key] ?? []}
                onChange={(value) => onChange({ ...fields, [def.key]: value })}
              />
            </div>
          </div>
        )
      })}

      {typed && (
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
                  onClick={() => onChange({ ...fields, [TYPE_KEY]: active ? '' : type })}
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
                onChange({ ...fields, [NUMBER_KEY]: e.target.value.replace(/\D/g, '') })
              }
            />
          </div>
        </div>
      )}
    </div>
  )
}
