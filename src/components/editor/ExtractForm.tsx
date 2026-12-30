import { useId, useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import styles from '@/components/editor/Editor.module.scss'
import AliasInput from '@/components/editor/AliasInput'
import QuestionFieldsEditor, {
  type KnownFieldValues,
} from '@/components/editor/QuestionFieldsEditor'
import {
  EPOCHS,
  categoriesOf,
  epochOf,
  fieldDefsFor,
  kindOf,
  stylesOf,
  type ExtractDraft,
} from '@/components/editor/extractDraft'
import { extractGain } from '@/hooks/useMediaVolume'
import type { CategoryInfo, Question } from '@/types'

interface ExtractFormProps {
  draft: ExtractDraft
  onChange: (patch: Partial<ExtractDraft>) => void
  categories: CategoryInfo[]
  /** La banque : ses valeurs connues et ses styles sont proposés */
  bank: Question[]
  /** Dans une colonne étroite (import) : le thème s'y choisit ailleurs */
  narrow?: boolean
}

/** Les valeurs de champs de la banque, les plus fréquentes d'abord */
function knownValuesOf(bank: Question[]): KnownFieldValues {
  const counts: Record<string, Map<string, number>> = {}
  for (const q of bank) {
    for (const [key, value] of Object.entries(q.fields ?? {})) {
      const map = (counts[key] ??= new Map())
      map.set(value, (map.get(value) ?? 0) + 1)
    }
  }
  return Object.fromEntries(
    Object.entries(counts).map(([key, map]) => [
      key,
      [...map].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count),
    ])
  )
}

export function ThemeChips({
  categories,
  selected,
  onChange,
}: {
  categories: CategoryInfo[]
  selected: string[]
  onChange: (selected: string[]) => void
}) {
  return (
    <Chips
      label="Thème"
      options={categories.map((c) => ({ value: c.id, label: c.name }))}
      selected={selected}
      onToggle={(id) =>
        onChange(selected.includes(id) ? selected.filter((c) => c !== id) : [...selected, id])
      }
    />
  )
}

function Chips({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string
  options: { value: string; label: string }[]
  selected: string[]
  onToggle: (value: string) => void
}) {
  const id = useId()
  return (
    <div className={styles.field} role="group" aria-labelledby={id}>
      <span id={id} className={styles.label}>
        {label}
      </span>
      <div className={styles.chips}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.chip}
            aria-pressed={selected.includes(option.value)}
            onClick={() => onToggle(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }))

/** Les champs d'un extrait : la même fiche dans l'éditeur et à l'import. */
export default function ExtractForm({
  draft,
  onChange,
  categories,
  bank,
  narrow = false,
}: ExtractFormProps) {
  const id = useId()
  const kind = kindOf(draft.categories, categories)
  const epoch = epochOf(draft.tags)
  const chosenStyles = stylesOf(draft.tags)
  const known = useMemo(() => knownValuesOf(bank), [bank])
  const themeKey = draft.categories.join('|')
  // Les styles déjà donnés aux extraits de ces thèmes (« Rock » pour les chansons)
  const bankStyles = useMemo(() => {
    const ids = themeKey.split('|')
    const found = bank
      .filter((q) => categoriesOf(q).some((c) => ids.includes(c)))
      .flatMap((q) => stylesOf(q.tags ?? []))
    return [...new Set(found)].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [bank, themeKey])
  const volume = Math.round(extractGain(draft) * 100)
  const styleOptions = [...new Set([...bankStyles, ...chosenStyles])]

  return (
    <div className={`${styles.form} ${narrow ? styles.formNarrow : ''}`}>
      <div className={styles.pair}>
        <div className={styles.field}>
          <label htmlFor={`${id}-answer`} className={styles.label}>
            Réponse
          </label>
          <input
            id={`${id}-answer`}
            type="text"
            className={styles.input}
            value={draft.answer}
            autoComplete="off"
            onChange={(e) => onChange({ answer: e.target.value })}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-aliases`} className={styles.label}>
            Aussi accepté
          </label>
          <AliasInput
            id={`${id}-aliases`}
            aliases={draft.aliases}
            answer={draft.answer}
            onChange={(aliases) => onChange({ aliases })}
          />
        </div>
      </div>

      <QuestionFieldsEditor
        kind={kind}
        defs={fieldDefsFor(draft.categories, kind)}
        fields={draft.fields}
        guess={draft.guess}
        known={known}
        onChange={(fields, guess) => onChange({ fields, guess })}
      />

      {!narrow && (
        <ThemeChips
          categories={categories}
          selected={draft.categories}
          onChange={(ids) => onChange({ categories: ids })}
        />
      )}
      <Chips
        label="Époque"
        options={asOptions(EPOCHS)}
        selected={epoch ? [epoch] : []}
        onToggle={(tag) =>
          onChange({ tags: tag === epoch ? chosenStyles : [tag, ...chosenStyles] })
        }
      />
      {styleOptions.length > 0 && (
        <Chips
          label="Style"
          options={asOptions(styleOptions)}
          selected={chosenStyles}
          onToggle={(tag) =>
            onChange({
              tags: draft.tags.includes(tag)
                ? draft.tags.filter((t) => t !== tag)
                : [...draft.tags, tag],
            })
          }
        />
      )}

      <div className={styles.hintRow}>
        <div className={styles.field}>
          <label htmlFor={`${id}-hint`} className={styles.label}>
            Indice
          </label>
          <input
            id={`${id}-hint`}
            type="text"
            className={styles.input}
            value={draft.hint}
            autoComplete="off"
            onChange={(e) => onChange({ hint: e.target.value })}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-volume`} className={styles.label}>
            Volume
          </label>
          <div className={styles.volume}>
            <input
              id={`${id}-volume`}
              type="range"
              min={5}
              max={100}
              value={volume}
              aria-valuetext={`${volume} %`}
              onChange={(e) => onChange({ volume: Number(e.target.value) })}
            />
            <output htmlFor={`${id}-volume`}>{volume} %</output>
            <button
              type="button"
              className={styles.iconButton}
              disabled={draft.volume === undefined}
              onClick={() => onChange({ volume: undefined })}
              title="Volume détecté"
              aria-label="Revenir au volume détecté"
            >
              <RotateCcw size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <label className={styles.switchLabel}>
          <input
            type="checkbox"
            className={styles.switch}
            checked={draft.still}
            onChange={(e) => onChange({ still: e.target.checked })}
          />
          Image fixe
        </label>
      </div>
    </div>
  )
}
