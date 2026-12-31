/** La bibliothèque : les sons du jeu par œuvre, et ce qu'on en cherche. */
import type { Sound, Work } from '@/api/library'
import type { Category, CategoryInfo } from '@/types'
import { normalizeAnswer } from '@/utils/answerNormalization'

export { libraryApi } from '@/api/library'
export type { NewProposal, PendingProposal, Proposal, Sound, Work } from '@/api/library'

/** Les œuvres de ces thèmes dont le titre, l'artiste ou un morceau contient la recherche */
export function searchWorks(works: Work[], query: string, categories?: Category[]): Work[] {
  const wanted = normalizeAnswer(query)
  // Un titre sans lettre latine se normalise à vide : on compare alors tel quel
  const raw = query.trim().toLowerCase()
  const matches = (text?: string) =>
    !!text && (wanted ? normalizeAnswer(text).includes(wanted) : text.toLowerCase().includes(raw))
  return works.filter(
    (work) =>
      (!categories || work.categories.some((id) => categories.includes(id))) &&
      (!raw ||
        matches(work.title) ||
        matches(work.artist) ||
        work.sounds.some((sound) => matches(sound.song) || matches(sound.artist)))
  )
}

export const countSounds = (works: Work[]) =>
  works.reduce((sum, work) => sum + work.sounds.length, 0)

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

/** Sous le titre d'une œuvre : son artiste, « 21 sons », ou « Film · 2012 » */
export function describeWork(work: Work, infos: CategoryInfo[]): string {
  if (work.sounds.length > 1) return `${work.sounds.length} sons`
  if (work.artist) return work.artist
  return [oneOf(work.categories[0], infos), work.year].filter(Boolean).join(' · ')
}

const SHORT: Record<string, string> = { Opening: 'OP', Ending: 'ED' }

/** « Haruka Kanata - OP2 » et son artiste ; sans morceau, « Opening 2 », sinon `null` */
export function describeSound({
  song,
  artist = '',
  type,
  number = '',
}: Sound): { name: string; detail: string } | null {
  if (song) {
    return { name: type ? `${song} - ${SHORT[type] ?? type}${number}` : song, detail: artist }
  }
  return type ? { name: `${type} ${number}`.trim(), detail: artist } : null
}
