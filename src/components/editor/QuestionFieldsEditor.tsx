import editor from '@/components/editor/Editor.module.scss'
import styles from '@/components/editor/QuestionFieldsEditor.module.scss'
import { useId } from 'react'
import ArtistInput from '@/components/editor/ArtistInput'
import FieldInput, { type KnownFieldValues } from '@/components/editor/FieldInput'
import { FIELD_DEFS, NUMBER_KEY, type FieldDef, type FieldKind } from '@/lib/questionFields'

interface QuestionFieldsEditorProps {
  kind: FieldKind
  /** Les champs à montrer, ceux du genre par défaut */
  defs?: FieldDef[]
  fields: Record<string, string>
  onChange: (fields: Record<string, string>) => void
  known?: KnownFieldValues
  marks?: Record<string, string>
  /** « Opening » : le morceau a un numéro */
  songType?: string
}

/** Les champs d'une question selon son genre, puis le numéro du morceau (animés). */
export default function QuestionFieldsEditor({
  kind,
  defs = FIELD_DEFS[kind],
  fields,
  onChange,
  known = {},
  marks = {},
  songType,
}: QuestionFieldsEditorProps) {
  const id = useId()
  if (defs.length === 0 && !songType) return null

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

      {songType && (
        <div
          className={`${editor.field} ${styles.number}`}
          data-key={NUMBER_KEY}
          data-mark={marks[NUMBER_KEY]}
        >
          <label htmlFor={`${id}-number`} className={editor.label}>
            {songType} n°
          </label>
          <input
            id={`${id}-number`}
            type="text"
            inputMode="numeric"
            className={editor.input}
            value={fields[NUMBER_KEY] ?? ''}
            maxLength={3}
            autoComplete="off"
            onChange={(e) =>
              onChange({ ...fields, [NUMBER_KEY]: e.target.value.replace(/\D/g, '') })
            }
          />
        </div>
      )}
    </div>
  )
}
