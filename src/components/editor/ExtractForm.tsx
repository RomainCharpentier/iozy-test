import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { RotateCcw } from 'lucide-react'
import styles from '@/components/editor/Editor.module.scss'
import ThemeIcon from '@/components/common/ThemeIcon'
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
import { isSongTheme } from '@/lib/game/modes'
import { themeNameOf } from '@/lib/game/subThemes'
import { artistNames, numberedTypeOf } from '@/lib/questionFields'
import { extractGain } from '@/hooks/useMediaVolume'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'
import { canMeasureLoudness, measureLoudness } from '@/lib/media/measureLoudness'
import { parseTimecode } from '@/utils/timecode'
import { extractYouTubeId } from '@/utils/youtube'
import type { CategoryInfo, Question } from '@/types'

export type FieldMark = 'gap' | 'new'

/** Un onglet de la fiche, ou ce qu'un joueur dit d'un son qu'il propose */
export type FormPart = 'answer' | 'extract' | 'details' | 'proposal'

/** L'onglet d'un champ ; numéro, créateur, style… sont dans « Détails » */
const MAIN_FIELDS = ['answer', 'theme', 'song', 'artist', 'year']
export const partOf = (key: string): FormPart =>
  key === 'video' ? 'extract' : MAIN_FIELDS.includes(key) ? 'answer' : 'details'

const NEW_THEME = '+'

interface ExtractFormProps {
  part: FormPart
  draft: ExtractDraft
  onChange: (patch: Partial<ExtractDraft>) => void
  /** Le média de l'extrait : son volume s'y mesure */
  mediaUrl?: string
  categories: CategoryInfo[]
  /** La banque : ses valeurs connues et ses styles sont proposés */
  bank?: Question[]
  /** « Nouveau thème », au bout de la liste */
  onAddTheme?: () => void
  /** Par champ : ce qui manque, et ce qui est suggéré sans être enregistré */
  marks?: Record<string, FieldMark>
  /** La plage de l'extrait, en haut de son onglet */
  children?: ReactNode
}

const NO_BANK: Question[] = []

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

/** La réponse d'une proposition, comme au serveur */
const PROPOSAL_MAX = 200

/** « +5,7 dB » */
const decibels = (value: number) =>
  `${value.toLocaleString('fr-FR', { signDisplay: 'exceptZero' })} dB`

const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }))

/** Les champs d'un extrait : les mêmes pour un son de la banque, proposé ou importé. */
export default function ExtractForm({
  part,
  draft,
  onChange,
  mediaUrl = '',
  categories,
  bank = NO_BANK,
  onAddTheme,
  marks = {},
  children,
}: ExtractFormProps) {
  const id = useId()
  const kind = kindOf(draft.categories, categories)
  const allDefs = fieldDefsFor(draft.categories, kind)
  const defsOf = (wanted: (key: string) => boolean) => allDefs.filter((def) => wanted(def.key))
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

  const fields = {
    kind,
    fields: draft.fields,
    known,
    marks,
    onChange: (next: Record<string, string>) => onChange({ fields: next }),
  }

  if (part === 'extract') {
    return (
      <div className={styles.form}>
        {children}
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
      </div>
    )
  }

  if (part === 'details') {
    return (
      <div className={styles.form}>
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
        <QuestionFieldsEditor
          {...fields}
          defs={defsOf((key) => partOf(key) === 'details')}
          songType={numberedTypeOf(draft.categories)}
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
        {!dated && (
          <div className={styles.field} data-key="epoch" data-mark={marks.epoch}>
            <label htmlFor={`${id}-epoch`} className={styles.label}>
              Époque
            </label>
            <select
              id={`${id}-epoch`}
              className={styles.input}
              value={epoch ?? ''}
              onChange={(e) =>
                onChange({ tags: [e.target.value, ...chosenStyles].filter(Boolean) })
              }
            >
              <option value="" />
              {EPOCHS.map((one) => (
                <option key={one}>{one}</option>
              ))}
            </select>
          </div>
        )}
      </div>
    )
  }

  const proposal = part === 'proposal'
  const names = defsOf((key) =>
    proposal
      ? key === 'artist' && draft.categories.some(isSongTheme)
      : key === 'song' || key === 'artist'
  )
  const year = defsOf((key) => key === 'year' && !proposal)
  return (
    <div className={styles.form}>
      <div className={styles.field} data-key="answer" data-mark={marks.answer}>
        <label htmlFor={`${id}-answer`} className={styles.label}>
          Réponse
        </label>
        <input
          id={`${id}-answer`}
          type="text"
          className={`${styles.input} ${styles.big}`}
          value={draft.answer}
          maxLength={proposal ? PROPOSAL_MAX : undefined}
          autoComplete="off"
          onChange={(e) => onChange({ answer: e.target.value })}
        />
      </div>
      <QuestionFieldsEditor {...fields} defs={names} />
      <div className={styles.themeRow}>
        <div className={styles.field} data-key="theme" data-mark={marks.theme}>
          <label htmlFor={`${id}-theme`} className={styles.label}>
            Thème
          </label>
          <div className={styles.themeSelect}>
            <ThemeIcon categoryId={draft.categories[0] ?? ''} size={18} />
            <select
              id={`${id}-theme`}
              className={styles.input}
              value={draft.categories.length === 1 ? draft.categories[0] : ''}
              onChange={(e) =>
                e.target.value === NEW_THEME
                  ? onAddTheme?.()
                  : onChange({ categories: [e.target.value] })
              }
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
              {onAddTheme && <option value={NEW_THEME}>Nouveau thème</option>}
            </select>
          </div>
        </div>
        <QuestionFieldsEditor {...fields} defs={year} />
      </div>
    </div>
  )
}
