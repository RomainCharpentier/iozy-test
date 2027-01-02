/**
 * La saisie d'un extrait, partagée par la fiche de l'éditeur et l'import : lecture d'une
 * question, contrôle, remplissage des champs vides et question à enregistrer.
 */
import type { AnswerSuggestion } from '@/services/suggestionService'
import {
  FIELD_DEFS,
  artistNames,
  PUBLIC_FIELD_KEYS,
  cleanFields,
  composeHint,
  fieldKindFor,
  NUMBER_KEY,
  numberedTypeOf,
  songTypeOf,
  TYPE_KEY,
  type FieldDef,
  type FieldKind,
} from '@/lib/questionFields'
import { parseAliases } from '@/lib/questionAliases'
import { normalizeAnswer } from '@/utils/answerNormalization'
import {
  formatTimecode,
  getQuestionStartTime,
  isValidStartTime,
  normalizeStartTime,
  parseTimecode,
} from '@/utils/timecode'
import { extractYouTubeId, extractYouTubeStartTime } from '@/utils/youtube'
import type { Category, CategoryInfo, Question } from '@/types'

export interface ExtractDraft {
  /** Le lien tel qu'il est tapé ; absent à l'import, où la vidéo est déjà choisie */
  mediaUrl?: string
  categories: Category[]
  answer: string
  aliases: string[]
  fields: Record<string, string>
  /** Époque et styles : les sous-thèmes de l'extrait */
  tags: string[]
  hint: string
  /** « m:ss » ou secondes */
  startText: string
  /** Vide : jusqu'à la fin de la vidéo */
  endText: string
  duration?: number
  still: boolean
  /** Validé par un éditeur : plus d'« Erreur possible » */
  checked?: boolean
  /** Niveau mesuré par YouTube (dB) */
  loudness?: number
  /** Volume choisi (%) ; absent : celui de la mesure */
  volume?: number
  /** Année de mise en ligne de la vidéo : préremplit l'année d'une chanson */
  videoYear?: string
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
  [extract.fields?.song, artistNames(extract.fields?.artist ?? '').join(' × ')]
    .filter(Boolean)
    .join(' · ') ||
  extract.hint ||
  ''

/** Ce qui peut manquer à un extrait, dans l'ordre de sa fiche */
export type Gap = 'answer' | 'theme' | 'song' | 'artist' | 'year' | 'epoch' | 'hint'

/** La chanson et l'artiste des thèmes qui en ont */
export function namesAsked(ids: Category[], kind: FieldKind): ('song' | 'artist')[] {
  if (asksSong(ids)) return ['song']
  return kind === 'anime' ? ['song', 'artist'] : kind === 'song' ? ['artist'] : []
}

/** Ce qui manque à un extrait de la banque */
export function gapsOf(question: Question, infos: CategoryInfo[]): Gap[] {
  const ids = categoriesOf(question)
  const kind = kindOf(ids, infos)
  const has = (key: string) => !!question.fields?.[key]?.trim()
  const dated = fieldDefsFor(ids, kind).some((def) => def.key === 'year')
  return [
    ...namesAsked(ids, kind).filter((key) => !has(key)),
    // L'année donne l'époque ; un thème sans année garde la sienne
    ...(dated
      ? has('year')
        ? []
        : (['year'] as const)
      : epochOf(question.tags ?? [])
        ? []
        : (['epoch'] as const)),
    ...(question.hint?.trim() ? [] : (['hint'] as const)),
  ]
}

/** Ce qui empêche d'ajouter un son à la banque */
export const blanksOf = (draft: ExtractDraft, infos: CategoryInfo[]): Gap[] => [
  ...(draft.answer.trim() ? [] : (['answer'] as const)),
  ...(draft.categories.length > 0 ? [] : (['theme'] as const)),
  ...(kindOf(draft.categories, infos) === 'song' && !draft.fields.artist?.trim()
    ? (['artist'] as const)
    : []),
]

export const emptyDraft = (startText = '0:00', still = false): ExtractDraft => ({
  categories: [],
  answer: '',
  aliases: [],
  fields: {},
  tags: [],
  hint: '',
  startText,
  endText: '',
  still,
})

export const draftOf = (question: Question): ExtractDraft => ({
  mediaUrl: question.mediaUrl,
  categories: categoriesOf(question),
  answer: question.answer,
  aliases: question.aliases ?? [],
  fields: question.fields ?? {},
  tags: question.tags ?? [],
  hint: question.hint ?? '',
  startText: formatTimecode(getQuestionStartTime(question)),
  endText: isValidStartTime(question.endTime) ? formatTimecode(question.endTime) : '',
  duration: question.duration,
  still: question.still === true,
  checked: question.checked,
  loudness: question.loudness,
  volume: question.volume,
})

/** L'identifiant d'une vidéo YouTube ; null pour un lien encore incomplet */
export const videoIdOf = (url = '') => {
  const id = extractYouTubeId(url)
  return id && /^[\w-]{11}$/.test(id) ? id : null
}

export const watchUrlOf = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`

/** Le lien saisi mène ailleurs que celui de l'extrait enregistré */
export function isSwapped(
  draft: Pick<ExtractDraft, 'mediaUrl'>,
  base: Pick<Question, 'mediaUrl'>
): boolean {
  if (draft.mediaUrl === undefined || draft.mediaUrl.trim() === base.mediaUrl) return false
  const id = videoIdOf(draft.mediaUrl)
  return !id || id !== videoIdOf(base.mediaUrl)
}

/**
 * L'année du clip dans une chanson qui n'en a pas. Un vieux titre est souvent mis en ligne bien
 * après sa sortie : elle ne contredit jamais l'époque cochée, et `fillEmpty` la remplace.
 */
export function withVideoYear(draft: ExtractDraft, kind: FieldKind): ExtractDraft {
  const { videoYear, fields } = draft
  if (!videoYear) return draft
  if (kind === 'song') {
    const epoch = epochOf(draft.tags)
    if (fields.year?.trim() || (epoch && epoch !== epochOfYear(videoYear))) return draft
    return { ...draft, fields: { ...fields, year: videoYear } }
  }
  return fields.year === videoYear ? { ...draft, fields: withoutYear(fields) } : draft
}

const withoutYear = ({ year: _year, ...fields }: Record<string, string>) => fields

/** Un autre lien : la plage, la durée, l'image fixe et le volume tenaient à l'ancienne vidéo */
export function withVideo(
  mediaUrl: string,
  base: Question,
  current: ExtractDraft
): Partial<ExtractDraft> {
  // L'année venue du lien précédent part avec lui
  const { videoYear, fields } = current
  const year = {
    videoYear: undefined,
    fields: videoYear && fields.year === videoYear ? withoutYear(fields) : fields,
  }
  if (!isSwapped({ mediaUrl }, base)) {
    const { startText, endText, duration, still, checked, loudness, volume } = draftOf(base)
    return { mediaUrl, ...year, startText, endText, duration, still, checked, loudness, volume }
  }
  return {
    mediaUrl,
    ...year,
    startText: formatTimecode(normalizeStartTime(extractYouTubeStartTime(mediaUrl) ?? 0)),
    endText: '',
    duration: undefined,
    still: false,
    checked: undefined,
    loudness: undefined,
    volume: undefined,
  }
}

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
    checked: _checked,
    tags: _tags,
    volume: _volume,
    duration: baseDuration,
    loudness: baseLoudness,
    ...rest
  } = base
  const kind = kindOf(draft.categories, infos)
  const defs = fieldDefsFor(draft.categories, kind)
  // Le thème donne le type de morceau ; hors des animes, ni type ni numéro ; une OST n'a pas de numéro
  const type = songTypeOf(draft.categories)
  const numbered = type ? numberedTypeOf(draft.categories) : kind === 'anime'
  const fields = cleanFields(type ? { ...draft.fields, [TYPE_KEY]: type } : draft.fields, [
    ...defs.map((def) => def.key),
    ...(numbered ? PUBLIC_FIELD_KEYS : type ? [TYPE_KEY] : []),
    // Changer de thème ne perd pas l'artiste : ce que la fiche ne montre plus reste
    ...Object.keys(base.fields ?? {}).filter((key) => !PUBLIC_FIELD_KEYS.includes(key)),
  ])
  // L'année donne l'époque ; sans elle, celle qui est cochée reste
  const epoch = epochOfYear(fields.year)
  const tags = epoch ? [epoch, ...stylesOf(draft.tags)] : draft.tags
  const answer = draft.answer.trim()
  const aliases = parseAliases(draft.aliases.join('\n'), answer)
  const end = endOf(draft)
  const swapped = isSwapped(draft, base)
  const videoId = swapped && videoIdOf(draft.mediaUrl)
  const duration = draft.duration ?? (swapped ? undefined : baseDuration)
  const loudness = draft.loudness ?? (swapped ? undefined : baseLoudness)
  return {
    ...rest,
    ...(videoId ? { type: 'video' as const, mediaUrl: watchUrlOf(videoId) } : {}),
    category: draft.categories.length === 1 ? draft.categories[0] : draft.categories,
    answer,
    // L'indice d'un anime vaut pour tous ses sons : jamais l'année d'un seul opening
    hint: draft.hint.trim() || (kind !== 'anime' && composeHint(fields, defs)) || undefined,
    ...(aliases.length > 0 ? { aliases } : {}),
    ...(Object.keys(fields).length > 0 ? { fields } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    startTime: parseTimecode(draft.startText) ?? 0,
    ...(end ? { endTime: end } : {}),
    ...(duration ? { duration } : {}),
    ...(draft.still ? { still: true } : {}),
    ...(draft.checked ? { checked: true } : {}),
    ...(loudness !== undefined ? { loudness } : {}),
    ...(draft.volume !== undefined ? { volume: draft.volume } : {}),
  }
}

/** Sans thème encore, la saisie prend celui que l'IA propose : il décide des champs à remplir */
export const withTheme = (draft: ExtractDraft, { category }: AnswerSuggestion): ExtractDraft =>
  draft.categories.length > 0 || !category ? draft : { ...draft, categories: [category] }

/**
 * Reporte une proposition dans les champs vides, jamais par-dessus une saisie. Une proposition
 * qui parle d'une autre œuvre que la réponse déjà là est laissée de côté.
 */
export function fillEmpty(
  draft: ExtractDraft,
  suggestion: AnswerSuggestion,
  kind: FieldKind
): ExtractDraft {
  const answer = draft.answer.trim() || suggestion.answer
  if (normalizeAnswer(answer) !== normalizeAnswer(suggestion.answer)) return draft
  const fields = { ...draft.fields }
  const chosen = epochOf(draft.tags)
  const found = epochOfYear(suggestion.fields?.year)
  const keys = fieldDefsFor(draft.categories, kind).map((def) => def.key)
  if (numberedTypeOf(draft.categories)) keys.push(NUMBER_KEY)
  for (const key of keys) {
    const value = suggestion.fields?.[key]
    // L'année de la vidéo n'est qu'un repli
    const isFallback = key === 'year' && fields.year === draft.videoYear
    if (!value || (fields[key]?.trim() && !isFallback)) continue
    // L'année écraserait l'époque déjà choisie
    if (key === 'year' && chosen && chosen !== found) continue
    fields[key] = value
  }
  const styled = stylesOf(draft.tags).length > 0 || !suggestion.style
  return {
    ...draft,
    answer,
    aliases: draft.aliases.length > 0 ? draft.aliases : (suggestion.aliases ?? []),
    fields,
    tags: [
      ...(!chosen && found ? [found] : []),
      ...draft.tags,
      ...(styled ? [] : [suggestion.style!]),
    ],
    hint: draft.hint.trim() ? draft.hint : (suggestion.hint ?? ''),
  }
}

/** Une proposition choisie remplace la réponse et ce qui venait de la précédente */
export function pickSuggestion(
  draft: ExtractDraft,
  suggestion: AnswerSuggestion,
  kind: FieldKind
): ExtractDraft {
  const same = normalizeAnswer(draft.answer) === normalizeAnswer(suggestion.answer)
  return fillEmpty(
    {
      ...draft,
      answer: suggestion.answer,
      hint: suggestion.hint ?? '',
      aliases: same ? draft.aliases : [],
      fields: { ...draft.fields, ...suggestion.fields },
    },
    suggestion,
    kind
  )
}
