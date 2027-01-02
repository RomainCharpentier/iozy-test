/**
 * Champs structurés d'une question (artiste, chanson, année…) : le catalogue par
 * genre, partagé par l'éditeur (saisie) et le jeu (libellés, reveal).
 *
 * `answer` reste le titre. Les autres valeurs vont dans `Question.fields` ; `Question.guess`
 * dit lesquelles les joueurs doivent aussi trouver en partie. Les clés suivent la même règle
 * que le serveur (server/domain/questionFields.js).
 */
import { knownTheme } from '@/lib/game/knownThemes'
import { DEFAULT_CATEGORIES, type Question } from '@/types'

export type FieldKind = 'song' | 'anime' | 'series' | 'film' | 'game' | 'other'

export interface FieldDef {
  key: string
  label: string
  placeholder?: string
  /** Donne presque la réponse : absent de l'indice composé */
  revealing?: boolean
}

/** Type de morceau d'un anime, donné par son thème : montré dès la devinette, jamais à deviner */
const SONG_TYPES: Record<string, string> = {
  'animes-openings': 'Opening',
  'animes-endings': 'Ending',
  animes: 'OST',
}
export const songTypeOf = (categories: string[]): string | undefined =>
  categories.map((id) => SONG_TYPES[id]).find(Boolean)
/** Seuls les openings et les endings ont un numéro, jamais une OST */
export const numberedTypeOf = (categories: string[]): string | undefined => {
  const type = songTypeOf(categories)
  return type === SONG_TYPES.animes ? undefined : type
}
export const TYPE_KEY = 'type'
export const NUMBER_KEY = 'number'
/** Doit rester aligné sur PUBLIC_FIELD_KEYS (server/domain/questionFields.js) */
export const PUBLIC_FIELD_KEYS: readonly string[] = [TYPE_KEY, NUMBER_KEY]
export const FIELD_VALUE_MAX = 120

const YEAR: FieldDef = { key: 'year', label: 'Année', placeholder: 'ex. 1987' }

export const FIELD_DEFS: Record<FieldKind, FieldDef[]> = {
  song: [
    { key: 'artist', label: 'Artiste', placeholder: 'Artiste ou groupe', revealing: true },
    YEAR,
  ],
  anime: [
    { key: 'song', label: 'Chanson', placeholder: 'Nom du morceau', revealing: true },
    { key: 'artist', label: 'Artiste', placeholder: 'Artiste ou groupe', revealing: true },
    YEAR,
  ],
  series: [{ key: 'creator', label: 'Créateur', placeholder: 'Créateur ou créatrice' }, YEAR],
  film: [
    { key: 'director', label: 'Réalisateur', placeholder: 'Réalisateur ou réalisatrice' },
    YEAR,
  ],
  game: [
    { key: 'publisher', label: 'Éditeur', placeholder: 'ex. Nintendo' },
    { key: 'platform', label: 'Console', placeholder: 'ex. Super Nintendo' },
    YEAR,
  ],
  other: [],
}

const KIND_PATTERNS: Array<[FieldKind, RegExp]> = [
  ['series', /dessins?[- ]anim/],
  ['film', /films?[- ]anim/],
  ['anime', /anim[eé]s?|manga/],
  ['song', /chanson|musique|music|song|single|tube/],
  ['game', /jeux?|game|vid[eé]oludique/],
  ['series', /s[eé]ries?|tv|t[eé]l[eé]/],
  ['film', /films?|cin[eé]ma|movie|disney/],
]

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** Les genres d'un groupe, le premier par défaut. Comme `server/domain/answerDictionary.js` */
const GROUP_KINDS: Record<string, FieldKind[]> = {
  animes: ['anime'],
  musique: ['song'],
  disney: ['film', 'series'],
  ecrans: ['film', 'series'],
  jeux: ['game'],
}

/**
 * Le genre d'un thème : son groupe décide pour un thème ajouté ; un thème d'origine garde le sien
 * où qu'on le range (les extraits d'« Animes openings » ont une chanson et un numéro).
 */
function kindOfTheme(theme: { id: string; name?: string; group?: string }): FieldKind | undefined {
  const text = normalize(`${theme.id} ${theme.name ?? ''}`)
  const own = KIND_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0]
  const isDefault = DEFAULT_CATEGORIES.some(({ id }) => id === theme.id)
  const kinds = isDefault ? undefined : GROUP_KINDS[theme.group ?? '']
  return !kinds || (own && kinds.includes(own)) ? own : kinds[0]
}

/**
 * Le genre d'après les catégories de la question (identifiant ou nom, catégories créées par
 * l'utilisateur comprises) : la première reconnue l'emporte. Même règle que l'aide au nommage.
 */
export function fieldKindFor(
  categories: Array<string | { id: string; name?: string; group?: string }>
): FieldKind {
  for (const category of categories) {
    const kind = kindOfTheme(
      typeof category === 'string' ? { id: category, group: knownTheme(category)?.group } : category
    )
    if (kind) return kind
  }
  return 'other'
}

/** Libellé d'une clé, connue ou non (repli : la clé, avec une capitale) */
export function fieldLabel(key: string): string {
  if (key === NUMBER_KEY) return 'Numéro'
  for (const defs of Object.values(FIELD_DEFS)) {
    const found = defs.find((def) => def.key === key)
    if (found) return found.label
  }
  return key.charAt(0).toUpperCase() + key.slice(1)
}

/** Champs de la question sans valeur vide, et seulement ceux de `allowed` si fourni */
export function cleanFields(
  fields: Record<string, string> | undefined,
  allowed?: readonly string[]
): Record<string, string> {
  const clean: Record<string, string> = {}
  for (const [key, value] of Object.entries(fields ?? {})) {
    const text = typeof value === 'string' ? value.trim().slice(0, FIELD_VALUE_MAX) : ''
    if (!text || (allowed && !allowed.includes(key))) continue
    clean[key] = text
  }
  return clean
}

/** « Opening 1 » : le type de morceau montré aux joueurs, ou null s'il n'y en a pas */
export function formatSongType(fields: Record<string, string> | undefined): string | null {
  const type = fields?.[TYPE_KEY]?.trim()
  if (!type) return null
  const number = fields?.[NUMBER_KEY]?.trim()
  return number ? `${type} ${number}` : type
}

/** L'indice laissé vide, composé avec les champs qui ne donnent pas la réponse (« Nintendo · 2013 ») */
export function composeHint(fields: Record<string, string>, defs: FieldDef[]): string {
  return defs
    .filter((def) => !def.revealing && fields[def.key])
    .map((def) => fields[def.key])
    .join(' · ')
}

// Comme `server/domain/questionFields.js`, qui a le dernier mot à l'enregistrement
const BETWEEN_ARTISTS = /\s*,(?!\s*and\b|\d)\s*|\s+(?:×|x(?!\s+(?:×|feat|ft))|[Ff](?:ea)?t\.?)\s+/

/** « Lady Gaga × Bruno Mars », « X feat. Y » : les artistes d'un morceau, un par un */
export const artistNames = (artist: string): string[] =>
  artist
    .split(BETWEEN_ARTISTS)
    .map((name) => name.trim())
    .filter(Boolean)

/** Les champs de la question à deviner en partie : { clé, libellé } dans l'ordre de `guess` */
export function guessFieldsOf(
  question: Pick<Question, 'guess' | 'artists'>
): Array<{ key: string; label: string }> {
  return (question.guess ?? [])
    .filter((key) => !PUBLIC_FIELD_KEYS.includes(key))
    .map((key) => ({
      key,
      label:
        key === 'artist' && question.artists ? `${question.artists} artistes` : fieldLabel(key),
    }))
}
