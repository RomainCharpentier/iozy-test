/**
 * La saisie d'un extrait, partagée par la fiche de l'éditeur et l'import : lecture d'une
 * question, contrôle, remplissage des champs vides et question à enregistrer.
 */
import type { AnswerSuggestion } from '@/services/suggestionService'
import {
  FIELD_DEFS,
  buildQuestionFields,
  cleanFields,
  cleanGuess,
  composeHint,
  fieldKindFor,
  type FieldDef,
  type FieldKind,
} from '@/lib/questionFields'
import { parseAliases } from '@/lib/questionAliases'
import { normalizeAnswer } from '@/utils/answerNormalization'
import {
  formatTimecode,
  getQuestionStartTime,
  isValidStartTime,
  parseTimecode,
} from '@/utils/timecode'
import type { Category, CategoryInfo, Question } from '@/types'

export interface ExtractDraft {
  categories: Category[]
  answer: string
  aliases: string[]
  fields: Record<string, string>
  guess: string[]
  /** Époque et styles : les sous-thèmes de l'extrait */
  tags: string[]
  hint: string
  /** « m:ss » ou secondes */
  startText: string
  /** Vide : jusqu'à la fin de la vidéo */
  endText: string
  duration?: number
  still: boolean
  /** Niveau mesuré par YouTube (dB) */
  loudness?: number
  /** Volume choisi (%) ; absent : celui de la mesure */
  volume?: number
}

export const EPOCHS = [
  'Avant 1980',
  'Années 80',
  'Années 90',
  'Années 2000',
  'Années 2010',
  'Années 2020',
]
const isEpoch = (tag: string) => EPOCHS.includes(tag)
export const epochOf = (tags: string[]) => tags.find(isEpoch)
export const stylesOf = (tags: string[]) => tags.filter((tag) => !isEpoch(tag))

/** « 1987 » → « Années 80 » ; rien pour une année illisible ou hors des époques connues */
export function epochOfYear(year: string | undefined): string | undefined {
  if (!/^\d{4}$/.test(year ?? '')) return undefined
  const decade = Math.floor(Number(year) / 10) * 10
  const epoch = decade < 1980 ? 'Avant 1980' : `Années ${decade < 2000 ? decade % 100 : decade}`
  return isEpoch(epoch) ? epoch : undefined
}

export const categoriesOf = (question: Pick<Question, 'category'>): Category[] =>
  Array.isArray(question.category) ? question.category : [question.category]

export const kindOf = (ids: Category[], infos: CategoryInfo[]): FieldKind =>
  fieldKindFor(ids.map((id) => infos.find((c) => c.id === id) ?? id))

/** On y devine le film à sa chanson */
const asksSong = (ids: Category[]) => ids.some((id) => id === 'disney' || id === 'films-animes')

/** Les champs du genre ; Disney et les films animés ont en plus la chanson, qu'aucun film n'a */
export function fieldDefsFor(ids: Category[], kind: FieldKind): FieldDef[] {
  const defs = FIELD_DEFS[kind]
  if (!asksSong(ids) || defs.some((def) => def.key === 'song')) return defs
  return [{ key: 'song', label: 'Chanson', placeholder: 'Nom du morceau' }, ...defs]
}

/** Ce qui se lit sous la réponse : le morceau et l'artiste, sinon l'indice */
export const subtitleOf = (extract: { fields?: Record<string, string>; hint?: string }) =>
  [extract.fields?.song, extract.fields?.artist].filter(Boolean).join(' · ') || extract.hint || ''

/** Il manque l'indice, l'époque, ou l'artiste / le morceau des thèmes qui en ont un */
export function isIncomplete(question: Question, infos: CategoryInfo[]): boolean {
  if (!question.hint?.trim() || !epochOf(question.tags ?? [])) return true
  const ids = categoriesOf(question)
  const needed = asksSong(ids)
    ? ['song']
    : ids.some((id) => /opening|ending/.test(id))
      ? ['song', 'artist']
      : kindOf(ids, infos) === 'song'
        ? ['artist']
        : []
  return needed.some((key) => !question.fields?.[key]?.trim())
}

export const emptyDraft = (startText = '0:00', still = false): ExtractDraft => ({
  categories: [],
  answer: '',
  aliases: [],
  fields: {},
  guess: [],
  tags: [],
  hint: '',
  startText,
  endText: '',
  still,
})

export const draftOf = (question: Question): ExtractDraft => ({
  categories: categoriesOf(question),
  answer: question.answer,
  aliases: question.aliases ?? [],
  fields: question.fields ?? {},
  guess: question.guess ?? [],
  tags: question.tags ?? [],
  hint: question.hint ?? '',
  startText: formatTimecode(getQuestionStartTime(question)),
  endText: isValidStartTime(question.endTime) ? formatTimecode(question.endTime) : '',
  duration: question.duration,
  still: question.still === true,
  loudness: question.loudness,
  volume: question.volume,
})

/** La fin saisie : undefined si vide, null si elle ne va pas (format, ou avant le début) */
export function endOf(draft: Pick<ExtractDraft, 'startText' | 'endText'>) {
  if (!draft.endText.trim()) return undefined
  const end = parseTimecode(draft.endText)
  return end !== null && end > (parseTimecode(draft.startText) ?? 0) ? end : null
}

/** « 0:12 à 0:42 », ou « 0:12 à la fin » quand on ne sait pas où la vidéo finit */
export function rangeLabel(draft: ExtractDraft): string {
  const end = endOf(draft) ?? draft.duration
  const start = formatTimecode(parseTimecode(draft.startText) ?? 0)
  return end ? `${start} à ${formatTimecode(end)}` : `${start} à la fin`
}

/** Ce qui empêche d'enregistrer, ou null */
export function draftError(draft: ExtractDraft): string | null {
  if (draft.categories.length === 0) return 'Choisis au moins un thème.'
  if (!draft.answer.trim()) return 'La réponse est obligatoire.'
  if (parseTimecode(draft.startText) === null) return `Début de l’extrait invalide.`
  if (endOf(draft) === null) return `Fin de l’extrait invalide.`
  return null
}

/** La question à enregistrer : `base` garde ce que la fiche ne montre pas (version…) */
export function questionOf(
  draft: ExtractDraft,
  infos: CategoryInfo[],
  base: Pick<Question, 'type' | 'mediaUrl'> & Partial<Question>
): Question {
  const {
    endTime: _end,
    fields: _fields,
    guess: _guess,
    aliases: _aliases,
    still: _still,
    tags: _tags,
    volume: _volume,
    ...rest
  } = base
  const kind = kindOf(draft.categories, infos)
  const defs = fieldDefsFor(draft.categories, kind)
  const fields = {
    ...(asksSong(draft.categories) ? cleanFields(draft.fields, ['song']) : {}),
    ...buildQuestionFields(kind, draft.fields, []).fields,
  }
  const guess = cleanGuess(fields, draft.guess)
  const answer = draft.answer.trim()
  const aliases = parseAliases(draft.aliases.join('\n'), answer)
  const end = endOf(draft)
  const duration = draft.duration ?? base.duration
  const loudness = draft.loudness ?? base.loudness
  return {
    ...rest,
    category: draft.categories.length === 1 ? draft.categories[0] : draft.categories,
    answer,
    // Indice laissé vide : composé avec les champs qui ne sont pas à deviner
    hint: draft.hint.trim() || composeHint(fields, guess, defs) || undefined,
    ...(aliases.length > 0 ? { aliases } : {}),
    ...(Object.keys(fields).length > 0 ? { fields } : {}),
    ...(guess.length > 0 ? { guess } : {}),
    ...(draft.tags.length > 0 ? { tags: draft.tags } : {}),
    startTime: parseTimecode(draft.startText) ?? 0,
    ...(end ? { endTime: end } : {}),
    ...(duration ? { duration } : {}),
    ...(draft.still ? { still: true } : {}),
    ...(loudness !== undefined ? { loudness } : {}),
    ...(draft.volume !== undefined ? { volume: draft.volume } : {}),
  }
}

/**
 * Reporte une proposition dans les champs vides, jamais par-dessus une saisie. Une proposition
 * qui parle d'une autre œuvre que la réponse déjà là est laissée de côté.
 * `guessNew` : un champ trouvé est « à deviner » quand le catalogue le prévoit (extrait neuf).
 */
export function fillEmpty(
  draft: ExtractDraft,
  suggestion: AnswerSuggestion,
  kind: FieldKind,
  guessNew = false
): ExtractDraft {
  const answer = draft.answer.trim() || suggestion.answer
  if (normalizeAnswer(answer) !== normalizeAnswer(suggestion.answer)) return draft
  const fields = { ...draft.fields }
  const guess = [...draft.guess]
  for (const def of fieldDefsFor(draft.categories, kind)) {
    const found = suggestion.fields?.[def.key]
    if (!found || fields[def.key]?.trim()) continue
    fields[def.key] = found
    if (guessNew && def.guessByDefault && !guess.includes(def.key)) guess.push(def.key)
  }
  const epoch = epochOf(draft.tags) ? undefined : epochOfYear(suggestion.fields?.year)
  return {
    ...draft,
    answer,
    aliases: draft.aliases.length > 0 ? draft.aliases : (suggestion.aliases ?? []),
    fields,
    guess,
    tags: epoch ? [epoch, ...draft.tags] : draft.tags,
    hint: draft.hint.trim() ? draft.hint : (suggestion.hint ?? ''),
  }
}
