import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { RotateCcw } from 'lucide-react'
import styles from '@/components/editor/Editor.module.scss'
import AliasInput from '@/components/editor/AliasInput'
import type { KnownFieldValues } from '@/components/editor/FieldInput'
import QuestionFieldsEditor from '@/components/editor/QuestionFieldsEditor'
import {
  EPOCHS,
  categoriesOf,
  endOf,
  epochOf,
  epochOfYear,
  fieldDefsFor,
  kindOf,
  stylesOf,
  type ExtractDraft,
} from '@/components/editor/extractDraft'
import { themeNameOf } from '@/lib/game/subThemes'
import { artistNames } from '@/lib/questionFields'
import { extractGain } from '@/hooks/useMediaVolume'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'
import { canMeasureLoudness, measureLoudness } from '@/lib/media/measureLoudness'
import { parseTimecode } from '@/utils/timecode'
import { extractYouTubeId } from '@/utils/youtube'
import type { CategoryInfo, Question } from '@/types'

export type FieldMark = 'gap' | 'new'

/** Les champs qu'on remplit toujours ; les autres (studio, créateur…) attendent dans `more` */
const MAIN_FIELDS = ['song', 'artist', 'year']

interface ExtractFormProps {
  draft: ExtractDraft
  onChange: (patch: Partial<ExtractDraft>) => void
  /** Le média de l'extrait : son volume s'y mesure */
  mediaUrl: string
  categories: CategoryInfo[]
  /** La banque : ses valeurs connues et ses styles sont proposés */
  bank: Question[]
  /** Le thème se choisit ailleurs */
  narrow?: boolean
  /** Volume, image fixe, vidéo et champs rares */
  more?: boolean
  /** Par champ : ce qui manque, et ce qui est suggéré sans être enregistré */
  marks?: Record<string, FieldMark>
  /** Ce qui ne va pas avec le lien de la vidéo */
  videoError?: string | null
}

/** Les valeurs de champs de la banque, les plus fréquentes d'abord */
function knownValuesOf(bank: Question[]): KnownFieldValues {
  const counts: Record<string, Map<string, number>> = {}
  for (const q of bank) {
    for (const [key, value] of Object.entries(q.fields ?? {})) {
      const map = (counts[key] ??= new Map())
      for (const one of key === 'artist' ? artistNames(value) : [value]) {
        map.set(one, (map.get(one) ?? 0) + 1)
      }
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

/** « +5,7 dB » */
const decibels = (value: number) =>
  `${value.toLocaleString('fr-FR', { signDisplay: 'exceptZero' })} dB`

const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }))

/** Les champs d'un extrait : la même fiche pour un son de la banque, proposé ou importé. */
export default function ExtractForm({
  draft,
  onChange,
  mediaUrl,
  categories,
  bank,
  narrow = false,
  more = false,
  marks = {},
  videoError,
}: ExtractFormProps) {
  const id = useId()
  const kind = kindOf(draft.categories, categories)
  const allDefs = fieldDefsFor(draft.categories, kind)
  const defs = allDefs.filter((def) => more || MAIN_FIELDS.includes(def.key))
  const epoch = epochOf(draft.tags)
  // L'année donne l'époque : la choisir ne sert que sans année
  const dated =
    allDefs.some((def) => def.key === 'year') && !!epochOfYear(draft.fields.year?.trim())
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
  const videoId = extractYouTubeId(mediaUrl)
  const measurable = !!videoId && canMeasureLoudness()
  useYouTubeAPI()
  const [measuring, setMeasuring] = useState(false)
  // La fiche a pu passer à une autre vidéo pendant la mesure
  const mediaRef = useRef<string | null>(mediaUrl)
  mediaRef.current = mediaUrl
  useEffect(() => () => void (mediaRef.current = null), [])

  const detectVolume = async () => {
    onChange({ volume: undefined })
    if (draft.loudness !== undefined || !measurable) return
    setMeasuring(true)
    try {
      const start = parseTimecode(draft.startText) ?? 0
      const loudness = await measureLoudness(videoId, start, endOf(draft) ?? undefined)
      if (mediaRef.current !== mediaUrl) return
      if (loudness === null) toast.error('Cet extrait est muet.')
      else onChange({ loudness })
    } catch (error) {
      // Partage de l'onglet refusé : la personne a changé d'avis
      if (error instanceof DOMException && error.name === 'NotAllowedError') return
      console.error('Mesure du volume :', error)
      toast.error('Le volume n’a pas pu être mesuré.')
    } finally {
      setMeasuring(false)
    }
  }

  const styleOptions = [...new Set([...bankStyles, ...chosenStyles])]

  // Le lien se montre de lui-même quand il ne va pas
  const showVideo = draft.mediaUrl !== undefined && (more || !!marks.video || !!videoError)

  return (
    <div className={styles.form}>
      {showVideo && (
        <div className={styles.field} data-key="video" data-mark={marks.video}>
          <label htmlFor={`${id}-video`} className={styles.label}>
            Vidéo
          </label>
          <input
            id={`${id}-video`}
            type="url"
            className={styles.input}
            value={draft.mediaUrl}
            autoComplete="off"
            aria-invalid={!!videoError}
            aria-describedby={videoError ? `${id}-video-error` : undefined}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange({ mediaUrl: e.target.value })}
          />
          {videoError && (
            <small id={`${id}-video-error`} role="alert" className={styles.fieldError}>
              {videoError}
            </small>
          )}
        </div>
      )}
      <div className={styles.field} data-key="answer" data-mark={marks.answer}>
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
      <div className={styles.field} data-key="aliases" data-mark={marks.aliases}>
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

      {!narrow && (
        <div className={styles.field} data-key="theme" data-mark={marks.theme}>
          <label htmlFor={`${id}-theme`} className={styles.label}>
            Thème
          </label>
          <select
            id={`${id}-theme`}
            className={styles.input}
            value={draft.categories.length === 1 ? draft.categories[0] : ''}
            onChange={(e) => onChange({ categories: [e.target.value] })}
          >
            {draft.categories.length !== 1 && (
              <option value="" disabled>
                {draft.categories.map((one) => themeNameOf(one, categories)).join(', ')}
              </option>
            )}
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <QuestionFieldsEditor
        kind={kind}
        defs={defs}
        fields={draft.fields}
        known={known}
        marks={marks}
        onChange={(fields) => onChange({ fields })}
      />

      {!dated && (
        <div className={styles.field} data-key="epoch" data-mark={marks.epoch}>
          <label htmlFor={`${id}-epoch`} className={styles.label}>
            Époque
          </label>
          <select
            id={`${id}-epoch`}
            className={styles.input}
            value={epoch ?? ''}
            onChange={(e) => onChange({ tags: [e.target.value, ...chosenStyles].filter(Boolean) })}
          >
            <option value="" />
            {EPOCHS.map((one) => (
              <option key={one}>{one}</option>
            ))}
          </select>
        </div>
      )}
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
      <div className={styles.field} data-key="hint" data-mark={marks.hint}>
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

      {more && (
        <>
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
              {videoId && (
                <small title="Niveau mesuré">
                  {draft.loudness === undefined ? 'non mesuré' : decibels(draft.loudness)}
                </small>
              )}
              <button
                type="button"
                className={styles.iconButton}
                disabled={
                  measuring ||
                  (draft.volume === undefined && (draft.loudness !== undefined || !measurable))
                }
                onClick={() => void detectVolume()}
                title={draft.loudness === undefined ? 'Mesurer le volume' : 'Volume détecté'}
                aria-label={
                  draft.loudness === undefined ? 'Mesurer le volume' : 'Revenir au volume détecté'
                }
              >
                <RotateCcw
                  size={18}
                  aria-hidden="true"
                  className={measuring ? styles.spinner : undefined}
                />
              </button>
            </div>
          </div>
          <label className={styles.switchLabel}>
            <input
              type="checkbox"
              role="switch"
              className={styles.switch}
              checked={draft.still}
              onChange={(e) => onChange({ still: e.target.checked })}
            />
            Image fixe
          </label>
        </>
      )}
    </div>
  )
}
