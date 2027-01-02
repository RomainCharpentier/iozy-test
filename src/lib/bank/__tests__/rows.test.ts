/** Les lignes de la Bibliothèque : chercher, grouper, trier, repérer les doublons. */
import {
  blocksOf,
  filterRows,
  FIRST_VIEW,
  hintsFor,
  isClean,
  isDouble,
  rowOfDraft,
  rowOfSound,
  themesIn,
  tooLong,
  twinsOf,
  withBankTitle,
  type Row,
  type View,
} from '@/lib/bank/rows'
import { emptyDraft } from '@/components/editor/extractDraft'
import { universesOf } from '@/lib/game/universes'
import type { CategoryInfo } from '@/types'

const INFOS: CategoryInfo[] = [
  ['chansons', 'Chansons'],
  ['films', 'Films'],
  ['series', 'Séries'],
  ['animes-openings', 'Animes openings'],
  ['animes-endings', 'Animes endings'],
].map(([id, name]) => ({ id, name }))

const sound = (title: string, category: string, more: Record<string, unknown> = {}): Row =>
  rowOfSound({ video: title + (more.song ?? ''), start: 0, title, categories: [category], ...more })
const song = (title: string, artist: string, more = {}) =>
  sound(title, 'chansons', { artist, ...more })
const anime = (title: string, type: string, number: string, name: string) =>
  sound(title, type === 'Ending' ? 'animes-endings' : 'animes-openings', {
    type,
    number,
    song: name,
  })

const ROWS = [
  song('Déjà vu', 'Beyoncé × Jay-Z', { year: '2006', tags: ['Pop'] }),
  song('Halo', 'Beyonce', { year: '2008' }),
  song('Africa', 'Toto', { year: '1982' }),
  anime('Naruto', 'Ending', '1', 'Wind'),
  anime('Naruto', 'Opening', '10', 'Newsong'),
  anime('Naruto', 'Opening', '2', 'Haruka Kanata'),
  sound('24 heures chrono', 'series', { year: '2001' }),
  sound('Skyfall', 'films'),
]
const see = (patch: Partial<View>) => ({ ...FIRST_VIEW, ...patch })
const found = (query: string) => filterRows(ROWS, see({ query }), null).map((row) => row.title)
const shape = (patch: Partial<View>, rows = ROWS) =>
  blocksOf(rows, see(patch), INFOS).map((b) => [b.section, b.title, b.rows.length])

describe('lignes de la Bibliothèque', () => {
  it('cherche par débuts de mots, sans accent ni casse, dans tout le son', () => {
    expect(found('deja')).toEqual(['Déjà vu'])
    expect(found('BEYONCE')).toEqual(['Déjà vu', 'Halo'])
    expect(found('jay-z beyoncé')).toEqual(['Déjà vu'])
    expect(found('jay z feat beyoncé')).toEqual(['Déjà vu'])
    expect(found('wind')).toEqual(['Naruto'])
    expect(found('frica')).toEqual([])
    const stars = rowOfSound({
      video: 'v',
      start: 0,
      title: 'N',
      categories: [],
      song: 'R★O★C★K★S',
    })
    expect(filterRows([stars], see({ query: 'rocks' }), null)).toHaveLength(1)
  })

  it('filtre par univers et par époque', () => {
    const universes = universesOf(
      INFOS.map(({ id }) => id),
      INFOS
    )
    const scope = `univers:${universes.find((u) => u.categories.includes('animes-openings'))!.id}`
    expect(filterRows(ROWS, see({ scope }), themesIn(scope, universes))).toHaveLength(3)
    expect(filterRows(ROWS, see({ epochs: ['Années 80'] }), null)[0].title).toBe('Africa')
    expect(filterRows(ROWS, see({ style: 'Pop' }), null)[0].title).toBe('Déjà vu')
  })

  it('« Tout » : une ligne par œuvre et par artiste à plusieurs chansons ; les chiffres d’abord', () => {
    expect(shape({})).toEqual([
      ['#', '24 heures chrono', 1],
      ['A', 'Africa', 1],
      ['B', 'Beyoncé', 2],
      ['N', 'Naruto', 3],
      ['S', 'Skyfall', 1],
    ])
  })

  it('dans une œuvre : les openings dans l’ordre, puis les endings', () => {
    const naruto = blocksOf(ROWS, see({}), INFOS).find((b) => b.title === 'Naruto')!
    expect(naruto.rows.map((row) => row.tag)).toEqual(['OP2', 'OP10', 'ED1'])
  })

  it('un opening ou un ending de plus de 2 min est suspect, sauf coupé', () => {
    const long = (category: string, more: object) => tooLong(sound('X', category, more))
    expect(long('animes-openings', { duration: 241 })).toBe(241)
    expect(long('animes-endings', { duration: 120 })).toBeUndefined()
    expect(long('animes-openings', { duration: 241, end: 90 })).toBeUndefined()
    expect(
      tooLong({ ...sound('X', 'animes-openings', { duration: 241 }), checked: true })
    ).toBeUndefined()
    expect(long('animes-openings', {})).toBeUndefined()
    expect(long('chansons', { duration: 241 })).toBeUndefined()
  })

  it('une recherche groupe aussi', () => {
    expect(shape({ query: 'naruto' }, ROWS.slice(3, 6))).toEqual([['N', 'Naruto', 3]])
  })

  it('une proposition prend le titre de la banque, jamais celui d’une suite', () => {
    const bank = [
      { ...anime('Katekyo Hitman Reborn!', 'Opening', '1', 'X'), aliases: ['Reborn'] },
      { ...sound('Shrek 2', 'films'), aliases: ['Shrek'] },
    ]
    const named = (answer: string, theme: string) =>
      withBankTitle({ answer }, [theme], bank, INFOS).answer
    expect(named('REBORN!', 'animes-endings')).toBe('Katekyo Hitman Reborn!')
    expect(named('REBORN!', 'films')).toBe('REBORN!')
    expect(named('Shrek', 'films')).toBe('Shrek')
    // Les deux titres sont dans la banque : chacun le sien
    bank.push(anime('Reborn!', 'Opening', '2', 'Y'))
    expect(named('REBORN!', 'animes-openings')).toBe('REBORN!')
  })

  it('un tri par année montre chaque son ; sans année à la fin', () => {
    const years = blocksOf(ROWS, see({ sort: 'year', asc: false }), INFOS).map((b) => b.section)
    expect(years).toEqual(['2008', '2006', '2001', '1982', '—', '—', '—', '—'])
  })

  it('par artiste : ceux qui n’en ont pas à la fin, dans les deux sens', () => {
    for (const asc of [true, false]) {
      expect(shape({ sort: 'artist', asc }).at(-1)?.[0]).toBe('—')
    }
  })

  it('« À vérifier » : le plus signalé d’abord', () => {
    const flagged = (title: string, flags: number) =>
      ({ ...sound(title, 'films'), issue: { key: title, status: 'ok', flags } }) as unknown as Row
    const rows = [flagged('A', 1), flagged('B', 3)]
    expect(shape({ list: 'review', sort: null }, rows).map(([, title]) => title)).toEqual([
      'B',
      'A',
    ])
  })

  it('doublons : même vidéo, ou même titre et même artiste ; une œuvre a plusieurs sons', () => {
    const halo = { ...song('Hâlo', 'Beyoncé'), id: 'x', video: 'autre' }
    expect(twinsOf(halo, ROWS, INFOS).map((row) => row.title)).toEqual(['Halo'])
    expect(isClean(halo, twinsOf(halo, ROWS, INFOS))).toBe(false)
    expect(twinsOf({ ...halo, artists: ['Depeche Mode'] }, ROWS, INFOS)).toEqual([])
    const naruto = { ...anime('Naruto', 'Opening', '3', 'Autre'), id: 'y' }
    expect(twinsOf(naruto, ROWS, INFOS)).toHaveLength(3)
    expect(isClean(naruto, twinsOf(naruto, ROWS, INFOS))).toBe(true)
    expect(isClean({ ...naruto, unsure: true }, [])).toBe(false)
  })

  it('doublon sûr : le même OP2 ou la même chanson, en tête ; par alias et sans thème aussi', () => {
    const op2 = { ...anime('Naruto', 'Opening', '2', ''), id: 'z', video: 'autre' }
    const twins = twinsOf(op2, ROWS, INFOS)
    expect(twins.map((row) => row.tag)).toEqual(['OP2', 'OP10', 'ED1'])
    expect(twins.map((row) => isDouble(op2, row))).toEqual([true, false, false])
    expect(isClean(op2, twins)).toBe(false)
    expect(isDouble({ ...op2, number: '', tag: 'OP', song: 'haruka kanata' }, twins[0])).toBe(true)

    expect(twinsOf({ ...op2, themes: [] }, ROWS, INFOS)).toHaveLength(3)
    const bank = [{ ...sound('SOS Fantômes', 'films'), aliases: ['Ghostbusters'] }]
    expect(twinsOf(sound('Ghostbusters', 'films'), bank, INFOS)).toHaveLength(1)
    // Saisi dans la fiche : le thème dit que c'est un opening
    const typed = { answer: 'naruto', categories: ['animes-openings'], fields: { number: '2' } }
    const draft = { id: '', ...rowOfDraft({ ...emptyDraft(), ...typed }, 'autre') }
    expect(isDouble(draft, twins[0])).toBe(true)
    // Un alias partagé avec une suite n'en fait pas le même OP2
    const sequel = { ...anime('Shippuden', 'Opening', '2', ''), aliases: ['Naruto'] }
    expect(twinsOf(op2, [sequel], INFOS)).toHaveLength(1)
    expect(isDouble(op2, sequel)).toBe(false)
  })

  it('propose les thèmes, époques et artistes que la recherche commence', () => {
    const hints = (query: string) =>
      hintsFor(query, ROWS, ['Années 80', 'Années 2000'], INFOS).map((h) => [
        h.kind,
        h.label,
        h.count,
      ])
    expect(hints('beyon')).toEqual([['artist', 'Beyoncé', 2]])
    expect(hints('chans')).toEqual([['scope', 'Chansons', 3]])
    expect(hints('années')).toEqual([
      ['epoch', 'Années 80', 1],
      ['epoch', 'Années 2000', 3],
    ])
    expect(hints('a')).toEqual([])
  })
})
