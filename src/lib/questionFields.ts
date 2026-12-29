/**
 * Champs structurés d'une question (artiste, chanson, année, studio…) : le catalogue par
 * genre, partagé par l'éditeur (saisie) et le jeu (libellés, reveal).
 *
 * `answer` reste le titre. Les autres valeurs vont dans `Question.fields` ; `Question.guess`
 * dit lesquelles les joueurs doivent aussi trouver en partie. Les clés suivent la même règle
 * que le serveur (server/domain/questionFields.js).
 */
import type { Question } from '@/types'

export type FieldKind = 'song' | 'anime' | 'series' | 'film' | 'game' | 'other'

export interface FieldDef {
  key: string
  label: string
  placeholder?: string
  /** Proposé « à deviner » dès qu'une valeur est saisie */
  guessByDefault?: boolean
}

/** Type de morceau d'un anime : montré dès la devinette, jamais à deviner */
export const SONG_TYPES = ['Opening', 'Ending', 'OST', 'Autre'] as const
export const TYPE_KEY = 'type'
export const NUMBER_KEY = 'number'
/** Doit rester aligné sur PUBLIC_FIELD_KEYS (server/domain/questionFields.js) */
export const PUBLIC_FIELD_KEYS: readonly string[] = [TYPE_KEY, NUMBER_KEY]
export const FIELD_VALUE_MAX = 120

const YEAR: FieldDef = { key: 'year', label: 'Année', placeholder: 'ex. 1987' }

export const FIELD_DEFS: Record<FieldKind, FieldDef[]> = {
  song: [
    { key: 'artist', label: 'Artiste', placeholder: 'Artiste ou groupe', guessByDefault: true },
    YEAR,
  ],
  anime: [
    { key: 'song', label: 'Chanson', placeholder: 'Nom du morceau', guessByDefault: true },
    { key: 'artist', label: 'Artiste', placeholder: 'Artiste ou groupe', guessByDefault: true },
    { key: 'studio', label: 'Studio', placeholder: 'ex. Pierrot' },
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

/**
 * Le genre d'après les catégories de la question (identifiant ou nom, catégories créées par
 * l'utilisateur comprises) : la première reconnue l'emporte. Même règle que l'aide au nommage.
 */
export function fieldKindFor(categories: Array<string | { id: string; name?: string }>): FieldKind {
  for (const category of categories) {
    const text = normalize(
      typeof category === 'string' ? category : `${category.id} ${category.name ?? ''}`
    )
    for (const [kind, pattern] of KIND_PATTERNS) {
      if (pattern.test(text)) return kind
    }
  }
  return 'other'
}

/** Libellé d'une clé, connue ou non (repli : la clé, avec une capitale) */
export function fieldLabel(key: string): string {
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

/** Clés à deviner : celles de `guess` qui ont une valeur, jamais type ni numéro */
export function cleanGuess(fields: Record<string, string>, guess: string[] | undefined): string[] {
  return [...new Set(guess ?? [])].filter(
    (key) => !PUBLIC_FIELD_KEYS.includes(key) && Object.hasOwn(fields, key)
  )
}

/** « Opening 1 » : le type de morceau montré aux joueurs, ou null s'il n'y en a pas */
export function formatSongType(fields: Record<string, string> | undefined): string | null {
  const type = fields?.[TYPE_KEY]?.trim()
  if (!type) return null
  const number = fields?.[NUMBER_KEY]?.trim()
  return number ? `${type} ${number}` : type
}

/**
 * Indice composé avec les champs qui ne sont pas à deviner (« Wit Studio · 2013 ») : sert
 * quand l'indice est laissé vide. Les champs à deviner n'y figurent jamais.
 */
export function composeHint(
  fields: Record<string, string>,
  guess: string[],
  defs: FieldDef[]
): string {
  return defs
    .filter((def) => !guess.includes(def.key) && fields[def.key])
    .map((def) => fields[def.key])
    .join(' · ')
}

/**
 * Les champs et clés à deviner à enregistrer pour une question : nettoyés, limités à ceux du
 * genre (+ type et numéro), et rien si tout est vide.
 */
export function buildQuestionFields(
  kind: FieldKind,
  fields: Record<string, string>,
  guess: string[]
): Pick<Question, 'fields' | 'guess'> {
  const allowed = [...FIELD_DEFS[kind].map((def) => def.key), ...PUBLIC_FIELD_KEYS]
  const clean = cleanFields(fields, allowed)
  if (Object.keys(clean).length === 0) return {}
  const keys = cleanGuess(clean, guess)
  return keys.length > 0 ? { fields: clean, guess: keys } : { fields: clean }
}

/** Les champs de la question à deviner en partie : { clé, libellé } dans l'ordre de `guess` */
export function guessFieldsOf(
  question: Pick<Question, 'guess'>
): Array<{ key: string; label: string }> {
  return (question.guess ?? [])
    .filter((key) => !PUBLIC_FIELD_KEYS.includes(key))
    .map((key) => ({ key, label: fieldLabel(key) }))
}
