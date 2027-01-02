/**
 * Les sons de la Bibliothèque en lignes de tableau : d'où qu'ils viennent (liste publique, banque
 * de l'éditeur, proposition, import), la même forme, qu'on cherche, trie et groupe ici.
 */
import type { PendingProposal, Sound } from '@/api/library'
import {
  blanksOf,
  categoriesOf,
  draftOf,
  endOf,
  epochOf,
  epochOfYear,
  gapsOf,
  stylesOf,
  videoIdOf,
  type ExtractDraft,
  type Gap,
} from '@/components/editor/extractDraft'
import { groupOf, universesOf, type Universe } from '@/lib/game/universes'
import { isSongTheme } from '@/lib/game/modes'
import { themeNameOf } from '@/lib/game/subThemes'
import { artistNames, numberedTypeOf } from '@/lib/questionFields'
import { questionKey, type LinkIssue } from '@/services/extractService'
import type { Category, CategoryInfo, Question } from '@/types'
import { parseTimecode } from '@/utils/timecode'

export interface Row {
  id: string
  /** Pas encore dans la banque : proposé par un joueur, ou chargé de YouTube */
  src?: 'proposal' | 'import'
  video: string
  start: number
  end?: number
  duration?: number
  /** Validé par un éditeur */
  checked?: boolean
  loudness?: number
  volume?: number
  title: string
  /** Ses autres réponses acceptées ; vide pour un son public */
  aliases: string[]
  song: string
  artists: string[]
  /** « OP2 » */
  tag: string
  type: string
  number: string
  year: string
  themes: Category[]
  epoch?: string
  styles: string[]
  gaps: Gap[]
  issue?: LinkIssue
  /** Qui l'a proposé */
  by?: string
  /** Le titre de la vidéo importée */
  videoTitle?: string
  /** Réponse de l'IA, à relire */
  unsure?: true
  /** Ses mots, pour la recherche */
  words: string
}

/** Ce qu'un éditeur a à traiter */
export type ListId = 'review' | 'gaps' | 'proposals' | 'imports'
/** Pourquoi un son est « À vérifier » */
export type Reason = 'flags' | 'link' | 'long'
export type SortKey = 'title' | 'artist' | 'theme' | 'year'

export interface View {
  /** '' : tout ; `univers:<id>` ; sinon un thème */
  scope: string
  list: ListId | null
  gap: Gap | null
  reason: Reason | null
  epochs: string[]
  style: string | null
  query: string
  /** null : l'ordre de la liste à traiter */
  sort: SortKey | null
  asc: boolean
}

export const FIRST_VIEW: View = {
  scope: '',
  list: null,
  gap: null,
  reason: null,
  epochs: [],
  style: null,
  query: '',
  sort: 'title',
  asc: true,
}

/** Une ligne, ou une œuvre ou un artiste à plusieurs sons */
export interface Block {
  key: string
  section: string | null
  title: string
  byArtist: boolean
  rows: Row[]
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' })
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const plainTexts = new Map<string, string>()
/** Les mots seuls : « Déjà-vu » → « deja vu ». Retenus : on relit toute la banque à chaque frappe */
export function plain(text: string): string {
  let words = plainTexts.get(text)
  if (words === undefined) {
    words = fold(text)
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
    plainTexts.set(text, words)
  }
  return words
}

// « R★O★C★K★S » se trouve aussi en un mot
const wordsOf = (...texts: (string | undefined)[]) => {
  const all = texts.filter(Boolean).join(' ')
  return ` ${plain(all)} ${fold(all).replace(/[^\p{L}\p{N}\s]+/gu, '')}`
}

const SHORT: Record<string, string> = { Opening: 'OP', Ending: 'ED', Autre: '' }
const TYPES = ['Opening', 'Ending', 'OST']
const typeRank = ({ type }: Row) => (TYPES.indexOf(type) + TYPES.length + 1) % (TYPES.length + 1)

type Named = Pick<Row, 'title' | 'themes'> & {
  fields: Record<string, string | undefined>
  tags: string[]
}
function named({ title, themes, fields, tags }: Named) {
  const { song = '', artist = '', type = '', number = '', year = '' } = fields
  return {
    title,
    song,
    artists: artistNames(artist),
    type,
    number,
    tag: type && (SHORT[type] ?? type) + number,
    year,
    themes,
    epoch: epochOf(tags) ?? epochOfYear(year),
    styles: stylesOf(tags),
  }
}

export const rowOfSound = ({
  video,
  start,
  end,
  duration,
  loudness,
  volume,
  title,
  categories,
  tags = [],
  ...fields
}: Sound): Row => ({
  id: `${video}|${start}`,
  ...{ video, start, end, duration, loudness, volume },
  ...named({ title, themes: categories, fields, tags }),
  aliases: [],
  gaps: [],
  words: wordsOf(title, fields.song, fields.artist, fields.type, fields.number),
})

/** Ce qu'on lit et joue d'une saisie */
export function rowOfDraft(draft: ExtractDraft, video: string) {
  const { answer, aliases, hint, tags, categories, duration, checked, loudness, volume } = draft
  // « OP2 » dès la saisie du numéro : à l'enregistrement, c'est le thème qui donne le type
  const type = draft.fields.number && numberedTypeOf(categories)
  const fields = type ? { ...draft.fields, type } : draft.fields
  return {
    video,
    start: parseTimecode(draft.startText) ?? 0,
    end: endOf(draft) ?? undefined,
    ...{ duration, checked, loudness, volume },
    ...named({ title: answer.trim(), themes: categories, fields, tags }),
    aliases,
    words: wordsOf(answer, ...Object.values(fields), ...aliases, hint),
  }
}

export function rowOfQuestion(question: Question, infos: CategoryInfo[], issue?: LinkIssue): Row {
  return {
    id: questionKey(question),
    ...rowOfDraft(draftOf(question), videoIdOf(question.mediaUrl) ?? ''),
    themes: categoriesOf(question),
    gaps: gapsOf(question, infos),
    issue,
  }
}

export const rowOfProposal = (
  { id, mediaUrl, author }: PendingProposal,
  draft: ExtractDraft,
  infos: CategoryInfo[]
): Row => ({
  id: `p:${id}`,
  src: 'proposal',
  ...rowOfDraft(draft, videoIdOf(mediaUrl) ?? ''),
  gaps: blanksOf(draft, infos),
  by: author?.pseudo,
})

/** Une vidéo chargée de YouTube, avec sa fiche en cours */
export interface ImportedVideo {
  videoId: string
  url: string
  title: string
  draft: ExtractDraft
  /** Réponse de l'IA, que personne n'a relue */
  unsure?: true
}

export const rowOfImport = (
  { videoId, title, draft, unsure }: ImportedVideo,
  infos: CategoryInfo[]
): Row => ({
  id: `i:${videoId}`,
  src: 'import',
  ...rowOfDraft(draft, videoId),
  gaps: blanksOf(draft, infos),
  videoTitle: title,
  unsure,
})

export const isSong = (row: Pick<Row, 'themes'>) =>
  row.themes.length > 0 && isSongTheme(row.themes[0])
/** Un générique dure 1 min 30 */
const LONG = 120
/** La durée d'un opening ou d'un ending trop long pour en être un : clip, version longue, compilation */
export function tooLong({
  themes,
  start,
  end,
  duration,
  checked,
}: Pick<Row, 'themes' | 'start' | 'end' | 'duration' | 'checked'>): number | undefined {
  const played = (end ?? duration ?? 0) - start
  return !checked && numberedTypeOf(themes) && played > LONG ? played : undefined
}
export const reasonsOf = (row: Row): Reason[] => [
  ...(row.issue?.flags ? ['flags' as const] : []),
  ...(row.issue && row.issue.status !== 'ok' ? ['link' as const] : []),
  ...(tooLong(row) ? ['long' as const] : []),
]
export const artistsLabel = (row: Row) => row.artists.join(' × ')
/** Le morceau d'une œuvre : « Haruka Kanata · OP2 » */
export const pieceOf = (row: Row) => [row.song, row.tag].filter(Boolean).join(' · ')
const universeOf = (row: Pick<Row, 'themes'>, infos: CategoryInfo[]) => {
  const theme = row.themes[0] ?? ''
  return groupOf(theme, infos) || theme
}

/** Les thèmes d'une portée ; null : tous */
export function themesIn(scope: string, universes: Universe[]): Category[] | null {
  if (!scope) return null
  return universes.find((u) => `univers:${u.id}` === scope)?.categories ?? [scope]
}

const BETWEEN_NAMES = ['x', 'et', 'feat', 'ft', 'avec']

/** Cherchées, ces lignes ; une adresse YouTube trouve sa vidéo */
function matcher(query: string): (row: Row) => boolean {
  const video = videoIdOf(query)
  if (video) return (row) => row.video === video
  const typed = plain(query).split(' ').filter(Boolean)
  // « gaga feat bruno » : le mot entre deux noms ne compte pas
  const names = typed.filter((word) => !BETWEEN_NAMES.includes(word))
  const words = names.length > 1 ? names : typed
  return (row) => words.every((word) => row.words.includes(` ${word}`))
}

type Filter = 'scope' | 'epochs' | 'style' | 'query'

/** Les lignes de la vue ; `except` : sans ce filtre, pour compter ce qu'il donnerait */
export function filterRows(
  rows: Row[],
  view: View,
  themes: Category[] | null,
  except?: Filter
): Row[] {
  const found = except === 'query' ? () => true : matcher(view.query)
  return rows.filter(
    (row) =>
      (except === 'scope' || !themes || row.themes.some((id) => themes.includes(id))) &&
      (except === 'epochs' ||
        view.epochs.length === 0 ||
        (!!row.epoch && view.epochs.includes(row.epoch))) &&
      (except === 'style' || !view.style || row.styles.includes(view.style)) &&
      (!view.gap || row.gaps.includes(view.gap)) &&
      (!view.reason || reasonsOf(row).includes(view.reason)) &&
      found(row)
  )
}

const letterOf = (text: string) => {
  const first = plain(text)[0] ?? ''
  return /[a-z]/.test(first) ? first.toUpperCase() : '#'
}

/** Dans une œuvre ou chez un artiste : par titre, les openings dans l'ordre, puis les endings */
const inBlock = (a: Row, b: Row) =>
  collator.compare(a.title, b.title) ||
  typeRank(a) - typeRank(b) ||
  Number(!a.number) - Number(!b.number) ||
  collator.compare(a.number, b.number) ||
  collator.compare(a.song, b.song)

/** Le plus signalé d'abord, les liens cassés ensuite, puis les erreurs possibles */
const urgency = ({ issue }: Row) => (issue ? (issue.flags ?? 0) + 1 : 0)

/**
 * Le tableau : trié, et groupé quand on feuillette par titre ou par artiste. Par titre, une œuvre
 * à plusieurs sons tient sur une ligne ; dans « Tout », un artiste à plusieurs chansons aussi. Par
 * artiste, chacun a la sienne. Une liste à traiter montre chaque son.
 */
export function blocksOf(rows: Row[], view: View, infos: CategoryInfo[]): Block[] {
  const { sort, asc, list, scope } = view
  const way = asc ? 1 : -1
  const single = (row: Row, section: string | null): Block => ({
    key: row.id,
    section,
    title: row.title,
    byArtist: false,
    rows: [row],
  })
  if (!sort) {
    const order =
      list === 'review'
        ? [...rows].sort((a, b) => urgency(b) - urgency(a) || collator.compare(a.title, b.title))
        : rows
    return order.map((row) => single(row, null))
  }

  if (!list && (sort === 'title' || sort === 'artist')) {
    const artistKey = (row: Row) => `artiste|${plain(row.artists[0]) || row.artists[0]}`
    const songsOf = new Map<string, number>()
    for (const row of rows) {
      if (row.artists.length === 0) continue
      songsOf.set(artistKey(row), (songsOf.get(artistKey(row)) ?? 0) + 1)
    }
    const blocks = new Map<string, Block>()
    for (const row of rows) {
      const song = isSong(row)
      const byArtist =
        row.artists.length > 0 &&
        (sort === 'artist' || (!scope && song && songsOf.get(artistKey(row))! > 1))
      const name = byArtist ? row.artists[0] : sort === 'artist' ? '' : row.title
      const key = byArtist
        ? artistKey(row)
        : song
          ? row.id
          : `${universeOf(row, infos)}|${plain(row.title) || row.title}`
      const block = blocks.get(key)
      if (block) block.rows.push(row)
      else {
        const section = name ? letterOf(name) : '—'
        blocks.set(key, { key, section, title: name || row.title, byArtist, rows: [row] })
      }
    }
    const sorted = [...blocks.values()].sort(
      (a, b) =>
        // Sans artiste : à la fin, dans les deux sens
        Number(a.section === '—') - Number(b.section === '—') ||
        // Les chiffres et symboles avant A, comme leur section
        way *
          (Number(a.section !== '#') - Number(b.section !== '#') ||
            collator.compare(plain(a.title) || a.title, plain(b.title) || b.title)) ||
        collator.compare(a.key, b.key)
    )
    for (const block of sorted) block.rows.sort(inBlock)
    return sorted
  }

  const valueOf = (row: Row) =>
    sort === 'artist'
      ? artistsLabel(row)
      : sort === 'theme'
        ? themeNameOf(row.themes[0] ?? '', infos)
        : sort === 'year'
          ? row.year
          : plain(row.title) || row.title
  const sectionOf = (row: Row, value: string) =>
    !value ? '—' : sort === 'year' || sort === 'theme' ? value : letterOf(value)
  return rows
    .map((row) => ({ row, value: valueOf(row) }))
    .sort(
      (a, b) =>
        Number(!a.value) - Number(!b.value) ||
        way * collator.compare(a.value, b.value) ||
        inBlock(a.row, b.row)
    )
    .map(({ row, value }) => single(row, sectionOf(row, value)))
}

type Sought = Omit<Row, 'gaps' | 'words'>
const plainTitle = ({ title }: Pick<Row, 'title'>) => plain(title) || title
const firstArtist = (row: Pick<Row, 'artists'>) => plain(row.artists[0] ?? '')

/** À coup sûr le même son : sa vidéo, sa chanson et son artiste, ou le même OP2 de la même œuvre */
export function isDouble(row: Sought, twin: Row): boolean {
  if (twin.video === row.video) return true
  if (isSong(row)) return !!firstArtist(row) && firstArtist(row) === firstArtist(twin)
  if (row.song && plain(row.song) === plain(twin.song)) return true
  // Le titre exact : « Fullmetal Alchemist » est aussi un alias de « Brotherhood », autre OP1
  return !!row.number && row.tag === twin.tag && plainTitle(row) === plainTitle(twin)
}

/**
 * Ceux de la banque qui sont peut-être le même son, les plus sûrs d'abord : même vidéo, ou même
 * titre ou alias (et artiste). Sans thème encore, on cherche partout.
 */
export function twinsOf(row: Sought, bank: Row[], infos: CategoryInfo[]): Row[] {
  const title = plainTitle(row)
  const artist = firstArtist(row)
  const universe = universeOf(row, infos)
  const named = (one: Sought, name: string) =>
    plainTitle(one) === name || one.aliases.some((alias) => plain(alias) === name)
  return bank
    .filter((other) => {
      if (other.id === row.id) return false
      if (other.video === row.video) return true
      if (!title || !(named(other, title) || named(row, plainTitle(other)))) return false
      if (universe && universeOf(other, infos) !== universe) return false
      return !isSong(row) || !artist || firstArtist(other) === artist
    })
    .sort((a, b) => Number(isDouble(row, b)) - Number(isDouble(row, a)) || inBlock(a, b))
}

/**
 * Une proposition sous le titre que la banque donne déjà à l'œuvre, pour ne pas la couper en deux :
 * « REBORN! » chez AniList est notre « Katekyo Hitman Reborn! ». Jamais celui d'une suite :
 * « Shrek 2 » accepte aussi « Shrek ».
 */
export function withBankTitle<T extends { answer: string; aliases?: string[] }>(
  found: T,
  themes: Category[],
  bank: Row[],
  infos: CategoryInfo[]
): T {
  const name = plain(found.answer)
  if (!name || themes.length === 0 || isSong({ themes })) return found
  const universe = universeOf({ themes }, infos)
  const near = bank.filter((row) => universeOf(row, infos) === universe)
  if (near.some((row) => plainTitle(row) === name)) return found
  const known = near.filter(
    (row) => row.aliases.some((alias) => plain(alias) === name) && !plainTitle(row).startsWith(name)
  )
  if (new Set(known.map(plainTitle)).size !== 1) return found
  return { ...found, answer: known[0].title, aliases: known[0].aliases }
}

/** À ajouter sans y regarder : rien ne manque, et rien de pareil dans la banque */
export const isClean = (row: Row, twins: Row[]) =>
  row.gaps.length === 0 && !row.unsure && !twins.some((twin) => isSong(row) || isDouble(row, twin))

/** Un raccourci de la recherche : un thème, une époque, un style, un artiste */
export interface Hint {
  kind: 'scope' | 'epoch' | 'style' | 'artist'
  value: string
  label: string
  count: number
}

const HINT_ARTISTS = 4

export function hintsFor(
  query: string,
  rows: Row[],
  epochs: string[],
  infos: CategoryInfo[]
): Hint[] {
  const wanted = plain(query)
  if (wanted.length < 2) return []
  const fits = (text: string) => ` ${plain(text)}`.includes(` ${wanted}`)
  const count = (test: (row: Row) => boolean) => rows.filter(test).length
  const themes = [...new Set(rows.flatMap((row) => row.themes))]
  const universes = universesOf(themes, infos).filter((u) => u.categories.length > 1)
  const styles = [...new Set(rows.flatMap((row) => row.styles))]
  const artists = new Map<string, Hint>()
  for (const { artists: names } of rows) {
    if (!names[0] || !fits(names[0])) continue
    const key = plain(names[0])
    const known = artists.get(key)
    if (known) known.count++
    else artists.set(key, { kind: 'artist', value: names[0], label: names[0], count: 1 })
  }
  return [
    ...universes
      .filter((u) => fits(u.name))
      .map((u) => ({
        kind: 'scope' as const,
        value: `univers:${u.id}`,
        label: u.name,
        count: count((row) => row.themes.some((id) => u.categories.includes(id))),
      })),
    ...themes
      .map((id) => ({ id, name: themeNameOf(id, infos) }))
      .filter(({ name }) => fits(name))
      .map(({ id, name }) => ({
        kind: 'scope' as const,
        value: id,
        label: name,
        count: count((row) => row.themes.includes(id)),
      })),
    ...epochs.filter(fits).map((epoch) => ({
      kind: 'epoch' as const,
      value: epoch,
      label: epoch,
      count: count((row) => row.epoch === epoch),
    })),
    ...styles.filter(fits).map((style) => ({
      kind: 'style' as const,
      value: style,
      label: style,
      count: count((row) => row.styles.includes(style)),
    })),
    ...[...artists.values()]
      .filter((hint) => hint.count > 1)
      .sort((a, b) => b.count - a.count)
      .slice(0, HINT_ARTISTS),
  ].filter((hint) => hint.count > 0)
}
