import editor from '@/components/editor/Editor.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useId } from 'react'
import { Loader2, Play } from 'lucide-react'
import type { FieldMark } from '@/components/editor/ExtractForm'
import { videoIdOf } from '@/components/editor/extractDraft'
import type { Row } from '@/lib/bank/rows'

interface VideoLinkFieldProps {
  label?: string
  value: string
  onChange: (value: string) => void
  /** Le lien va, sans mener à une vidéo : une playlist */
  valid?: boolean
  /** Ce qui ne va pas avec une vidéo au bon format */
  error?: string | null
  /** Le son qui a déjà cette vidéo */
  twin?: Row
  onHear: (row: Row) => void
  mark?: FieldMark
  busy?: boolean
  autoFocus?: boolean
}

/** Le lien YouTube d'un son : s'il est lisible, et si la bibliothèque l'a déjà */
export default function VideoLinkField({
  label = 'Lien YouTube',
  value,
  onChange,
  valid = false,
  error,
  twin,
  onHear,
  mark,
  busy = false,
  autoFocus = false,
}: VideoLinkFieldProps) {
  const id = useId()
  const wrong =
    value.trim() && !valid && !videoIdOf(value.trim()) ? 'Lien YouTube invalide.' : error
  return (
    <div className={editor.field} data-key="video" data-mark={mark}>
      <label htmlFor={id} className={editor.label}>
        {label}
      </label>
      <input
        id={id}
        type="url"
        className={editor.input}
        value={value}
        readOnly={busy}
        autoFocus={autoFocus}
        autoComplete="off"
        aria-invalid={!!wrong}
        aria-describedby={wrong ? `${id}-error` : undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => onChange(event.target.value)}
      />
      {busy && (
        <small role="status" className={editor.twin}>
          <Loader2 size={16} className={editor.spinner} aria-hidden="true" />
          Chargement…
        </small>
      )}
      {wrong && (
        <small id={`${id}-error`} role="alert" className={editor.fieldError}>
          {wrong}
        </small>
      )}
      {twin && (
        <div role="status" className={editor.twin}>
          <b>Déjà dans la bibliothèque</b>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => onHear(twin)}
            aria-label={`Écouter ${twin.title}`}
          >
            <Play size={16} fill="currentColor" aria-hidden="true" />
            <span>{twin.title}</span>
          </button>
        </div>
      )}
    </div>
  )
}
