/** La bibliothèque : les sons du jeu par œuvre, et ce qu'on en cherche. */
import type { Sound, Work } from '@/api/library'
import type { Category, CategoryInfo } from '@/types'
import { hasAllWords, normalizeAnswer } from '@/utils/answerNormalization'

export { libraryApi } from '@/api/library'
export type { NewProposal, PendingProposal, Proposal, Sound, Work } from '@/api/library'

/**
 * Les cartes de ces thèmes dont le titre ou un morceau contient la recherche. D'un artiste trouvé
 * par une chanson, on ne garde que les chansons trouvées ; un invité qui a sa carte n'est pas
 * cherché chez les autres. Les noms d'un duo se cherchent aussi ensemble.
 */
export function searchWorks(works: Work[], query: string, categories?: Category[]): Work[] {
  const wanted = normalizeAnswer(query)
  // Un titre sans lettre latine se normalise à vide : on compare alors tel quel
  const raw = query.trim().toLowerCase()
  const matches = (text?: string) =>
    !!text && (wanted ? normalizeAnswer(text).includes(wanted) : text.toLowerCase().includes(raw))
  const inTheme = categories
    ? works.filter((work) => work.categories.some((id) => categories.includes(id)))
    : works
  if (!raw) return inTheme
  const cards = new Set(works.filter((work) => work.artist).map((work) => work.title))
  // Cherché par ses deux noms, un duo ne sort qu'une fois, sur la première de ses cartes
  const duos = new Set<string>()
  const isDuo = (names: string[], key: string) => {
    if (duos.has(key) || !hasAllWords(names.join(' '), query)) return false
    if (names.some((name) => hasAllWords(name, query))) return false
    return !!duos.add(key)
  }
  return inTheme.flatMap((work) => {
    if (matches(work.title)) return [work]
    const sounds = work.sounds.filter(
      ({ video, start, song, artist, with: guests }) =>
        matches(song) ||
        matches(artist) ||
        guests?.some((name) => !cards.has(name) && matches(name)) ||
        (!!guests && isDuo([work.title, ...guests], `${video}|${start}`))
    )
    if (sounds.length === 0) return []
    return [work.artist ? { ...work, sounds } : work]
  })
}

/** Une vidéo et un début : ce qui désigne un extrait dans la bibliothèque, qui n'a pas son identifiant */
export const soundKey = ({ video, start }: Pick<Sound, 'video' | 'start'>) => `${video}|${start}`

/** Un duo est sur deux cartes : il compte une fois */
export const countSounds = (works: Work[]) =>
  new Set(works.flatMap((work) => work.sounds.map(soundKey))).size

/** Un seul : « Film », là où le thème dit « Films » */
const ONE: Record<string, string> = {
  chansons: 'Chanson',
  youtubeurs: 'YouTubeur',
  series: 'Série',
  films: 'Film',
  jeux: 'Jeu vidéo',
  'dessins-animes': 'Dessin animé',
  'films-animes': 'Film animé',
  animes: 'Anime',
  'animes-openings': 'Opening',
  'animes-endings': 'Ending',
}

export const oneOf = (category: Category, infos: CategoryInfo[]) =>
  ONE[category] ?? infos.find((info) => info.id === category)?.name ?? category

/** Sous le titre d'une carte : « 21 sons », « Film · 2012 », ou la seule chanson d'un artiste */
export function describeWork(work: Work, infos: CategoryInfo[]): string {
  if (work.sounds.length > 1) return `${work.sounds.length} sons`
  const only = work.artist && describeSound(work.sounds[0])
  if (only) return [only.name, only.detail].filter(Boolean).join(' · ')
  return [oneOf(work.categories[0], infos), work.year].filter(Boolean).join(' · ')
}

const SHORT: Record<string, string> = { Opening: 'OP', Ending: 'ED' }

/** « Haruka Kanata - OP2 » et son artiste, « Shallow » et « avec Bradley Cooper » ; sans morceau, « Opening 2 », sinon `null` */
export function describeSound({
  song,
  artist = '',
  with: guests,
  type,
  number = '',
}: Sound): { name: string; detail: string } | null {
  if (song) {
    return {
      name: type ? `${song} - ${SHORT[type] ?? type}${number}` : song,
      detail: guests ? `avec ${guests.join(', ')}` : artist,
    }
  }
  return type ? { name: `${type} ${number}`.trim(), detail: artist } : null
}
