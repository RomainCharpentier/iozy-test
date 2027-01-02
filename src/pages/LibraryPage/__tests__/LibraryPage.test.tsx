/**
 * La Bibliothèque de tous : chercher, filtrer, écouter ; proposer un son (doublon signalé, artiste
 * d'une chanson) et le retirer ; l'éditeur ajoute ou refuse. Serveur simulé (fetch).
 */
import { vi, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))
vi.mock('sonner', () => ({ toast }))
vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))
let canEdit = true
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => canEdit }))
vi.mock('@/hooks/useYouTubeAPI', () => ({ useYouTubeAPI: () => ({ isReady: true, error: null }) }))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<object>()),
  getYouTubeMetadata: vi.fn().mockResolvedValue({ title: 'Clip', videoId: '', thumbnailUrl: '' }),
  getYouTubeInfo: vi.fn().mockResolvedValue({ loudness: -3, duration: 200, videoYear: '2008' }),
}))

import LibraryPage, { forgetLibraryView } from '@/pages/LibraryPage/LibraryPage'
import { AccountProvider } from '@/lib/account/GameAccount'
import { useProposalCount } from '@/lib/bank/proposalCount'
import type { Sound } from '@/services/libraryService'

const reply = (status: number, body: unknown) =>
  ({
    ok: status < 300,
    status,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  }) as unknown as Response

const opening = { title: 'Naruto', start: 0, categories: ['animes-openings'], type: 'Opening' }
const song = { start: 0, categories: ['chansons'] }
const SOUNDS: Sound[] = [
  { ...opening, video: 'naruto00001', number: '1', song: 'R★O★C★K★S', tags: ['Années 2000'] },
  { ...opening, video: 'naruto00002', number: '2', song: 'Wind', tags: ['Années 2000'] },
  { ...song, video: 'beyonce0001', title: 'Déjà vu', artist: 'Beyoncé × Jay-Z', year: '2006' },
  { ...song, video: 'beyonce0002', title: 'Halo', artist: 'Beyoncé', year: '2008' },
  { video: 'skyfall0001', start: 0, title: 'Skyfall', categories: ['films'], year: '2012' },
]
const CATEGORIES = [
  { id: 'animes-openings', name: 'Animes openings' },
  { id: 'chansons', name: 'Chansons' },
  { id: 'films', name: 'Films' },
]

const PROPOSAL = {
  id: 'p1',
  mediaUrl: 'https://www.youtube.com/watch?v=africa00001',
  answer: 'Africa',
  category: 'chansons',
  artist: 'Toto',
  status: 'pending',
  createdAt: 'x',
}

let calls: { route: string; body: Record<string, unknown> | undefined }[] = []
const routes = () => calls.map((c) => c.route)

function mockServer(answers: Record<string, () => Response> = {}, signedIn = true) {
  calls = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = decodeURIComponent(String(input)).replace(/^.*\/api/, '')
    const route = `${init?.method ?? 'GET'} ${url}`
    calls.push({ route, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    if (answers[route]) return answers[route]()
    if (url === '/account/me') {
      return reply(200, {
        account: signedIn ? { pseudo: 'Nova', avatar: '', createdAt: 'x', level: 4 } : null,
      })
    }
    if (route === 'GET /library') return reply(200, SOUNDS)
    if (route === 'GET /categories') return reply(200, CATEGORIES)
    if (route === 'GET /questions') return reply(200, {})
    if (route === 'GET /proposals/mine' || route === 'GET /proposals') return reply(200, [])
    return reply(404, { error: 'inconnu' })
  })
}

/** Le lecteur de YouTube : ce qu'on lui demande, et ses événements */
interface FakePlayer {
  options: YT.PlayerOptions
  loadVideoById: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
}
let players: FakePlayer[] = []
function mockYouTube() {
  players = []
  class Player {
    options: YT.PlayerOptions
    loadVideoById = vi.fn()
    destroy = vi.fn()
    playVideo = vi.fn()
    pauseVideo = vi.fn()
    setVolume = vi.fn()
    mute = vi.fn()
    unMute = vi.fn()
    getCurrentTime = () => 5
    getDuration = () => 90
    constructor(_mount: unknown, options: YT.PlayerOptions) {
      this.options = options
      players.push(this)
      queueMicrotask(() => act(() => options.events?.onReady?.({ target: this } as never)))
    }
  }
  vi.stubGlobal('YT', { Player })
}
const say = (data: number) =>
  act(() => players[0].options.events?.onStateChange?.({ target: players[0], data } as never))

async function open(state?: object, more?: React.ReactNode) {
  const view = render(
    <MemoryRouter initialEntries={[{ pathname: '/bibliotheque', state }]}>
      <AccountProvider>
        <LibraryPage />
        {more}
      </AccountProvider>
    </MemoryRouter>
  )
  await act(async () => {})
  return view
}

const names = () =>
  [...(screen.queryByTestId('sounds')?.querySelectorAll('[data-id] b') ?? [])]
    .map((name) => name.textContent)
    .filter(Boolean)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const rail = () => within(screen.getByRole('navigation', { name: 'Thèmes' }))

beforeEach(() => {
  localStorage.clear()
  forgetLibraryView()
  canEdit = false
  mockYouTube()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Bibliothèque', () => {
  it('une ligne par œuvre ou par artiste, qui se déplie ; cherche sans accent ni casse', async () => {
    mockServer({}, false)
    await open()
    await waitFor(() => expect(names()).toEqual(['Beyoncé', 'Naruto', 'Skyfall']))
    click('Déplier Beyoncé')
    expect(names()).toEqual(['Beyoncé', 'Déjà vu', 'Halo', 'Naruto', 'Skyfall'])

    const search = screen.getByLabelText('Chercher un son')
    for (const [query, found] of [
      ['deja', ['Déjà vu']],
      ['BEYONCE', ['Beyoncé', 'Déjà vu', 'Halo']],
      ['wind', ['Naruto']],
    ] as const) {
      fireEvent.change(search, { target: { value: query } })
      await waitFor(() => expect(names()).toEqual(found))
    }
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(await screen.findByText('Aucun son trouvé')).toBeTruthy()
  })

  it('filtre par thème et par époque, et garde la vue au retour', async () => {
    mockServer()
    const first = await open()
    await waitFor(() => expect(names()).toHaveLength(3))
    fireEvent.click(rail().getByRole('button', { name: /Chansons/ }))
    expect(names()).toEqual(['Beyoncé'])
    first.unmount()
    await open()
    await waitFor(() => expect(names()).toEqual(['Beyoncé']))
    fireEvent.click(rail().getByRole('button', { name: /^Tout/ }))
    click('Années 2010, 1 son')
    expect(names()).toEqual(['Skyfall'])
  })

  it('« Proposer » part du thème du filtre, ou du plus présent de l’univers', async () => {
    const ending = { ...opening, categories: ['animes-endings'], type: 'Ending' }
    const endings = ['1', '2', '3'].map((number) => ({ ...ending, video: `end${number}`, number }))
    mockServer({
      'GET /library': () => reply(200, [...SOUNDS, ...endings]),
      'GET /categories': () =>
        reply(200, [...CATEGORIES, { id: 'animes-endings', name: 'Animes endings' }]),
    })
    await open()
    await waitFor(() => expect(names()).toHaveLength(3))
    for (const [filter, theme] of [
      [/^Animes\s*5$/, 'animes-endings'],
      [/^Animes openings/, 'animes-openings'],
      [/Chansons/, 'chansons'],
      [/^Tout/, ''],
    ] as const) {
      fireEvent.click(rail().getByRole('button', { name: filter }))
      click('Proposer')
      expect(screen.getByLabelText<HTMLSelectElement>('Thème').value).toBe(theme)
      click('Fermer')
    }
  })

  it('une panne du serveur propose de réessayer', async () => {
    mockServer({ 'GET /library': () => reply(500, {}) })
    await open()
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy()
  })

  it('un seul lecteur : il enchaîne les sons de la liste, et part quand on l’arrête', async () => {
    mockServer()
    await open()
    await waitFor(() => expect(names()).toHaveLength(3))
    click('Écouter tout, Naruto')
    await act(async () => {})
    expect(players[0].options.videoId).toBe('naruto00001')
    say(1)
    say(0)
    expect(players).toHaveLength(1)
    expect(players[0].loadVideoById).toHaveBeenLastCalledWith('naruto00002', 0)
    click('Arrêter')
    expect(screen.queryByTestId('player')).toBeNull()
    expect(players[0].destroy).toHaveBeenCalled()
  })

  it('trois vidéos illisibles de suite : on s’arrête', async () => {
    mockServer()
    await open()
    await waitFor(() => expect(names()).toHaveLength(3))
    click('Tout écouter')
    await act(async () => {})
    for (let i = 0; i < 3; i++) {
      act(() => players[0].options.events?.onError?.({ target: players[0], data: 150 } as never))
    }
    expect(toast.error).toHaveBeenCalledTimes(3)
    expect(screen.queryByTestId('player')).toBeNull()
  })

  it('un joueur n’a aucun outil d’éditeur ; la banque n’est même pas demandée', async () => {
    mockServer()
    await open()
    await waitFor(() => expect(names()).toHaveLength(3))
    expect(button('Proposer')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Ajouter|Modifier|À compléter|thème$/ })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(routes()).not.toContain('GET /questions')
  })
})

describe('Proposer un son', () => {
  const fill = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label, { selector: 'input, select' }), {
      target: { value },
    })
  const box = () => within(screen.getByRole('dialog'))

  it('sans compte : la connexion, rien d’autre', async () => {
    mockServer({}, false)
    await open({ propose: true })
    expect(box().getByRole('link', { name: 'Connexion' })).toBeTruthy()
    expect(screen.queryByLabelText('Lien YouTube')).toBeNull()
  })

  it('signale une vidéo déjà là, puis envoie une chanson avec son artiste ; on la retire', async () => {
    mockServer({
      'POST /proposals/mine': () => reply(201, PROPOSAL),
      'DELETE /proposals/mine/p1': () => reply(204, undefined),
    })
    await open()
    await waitFor(() => expect(names()).toHaveLength(3))
    click('Proposer')
    fill('Lien YouTube', 'https://youtu.be/skyfall0001?si=abc')
    expect(box().getByRole('button', { name: 'Écouter Skyfall' })).toBeTruthy()
    fill('Lien YouTube', 'https://m.youtube.com/watch?v=africa00001')
    expect(box().queryByRole('button', { name: /^Écouter/ })).toBeNull()

    fill('Thème', 'chansons')
    fill('Réponse', 'Africa')
    const submit = () => box().getByRole<HTMLButtonElement>('button', { name: 'Proposer' })
    expect(submit().disabled).toBe(true)
    fill('Artiste', 'Toto')
    fireEvent.click(submit())
    const mine = await box().findByRole('button', { name: 'Retirer « Africa »' })
    expect(box().getByText('En attente')).toBeTruthy()
    expect(calls.find((c) => c.route === 'POST /proposals/mine')?.body).toEqual({
      mediaUrl: 'https://m.youtube.com/watch?v=africa00001',
      answer: 'Africa',
      category: 'chansons',
      artist: 'Toto',
    })
    fireEvent.click(mine)
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Retirer « Africa »' })).toBeNull()
    )
  })
})

describe('Propositions (éditeur)', () => {
  const Count = () => <output data-testid="count">{useProposalCount()}</output>
  const pending = [{ ...PROPOSAL, author: { pseudo: 'Lou', look: null } }]
  const count = () => screen.getByTestId('count').textContent
  const undo = () =>
    (toast.mock.calls.at(-1)?.[1] as { action: { onClick: () => void } }).action.onClick
  beforeEach(() => {
    canEdit = true
  })

  it('ajoute telle quelle, avec ce que YouTube en dit ; le nombre en attente suit', async () => {
    let list: unknown[] = pending
    mockServer({
      'GET /proposals': () => reply(200, list),
      'POST /proposals/p1/accept': () => {
        list = []
        return reply(200, { ...PROPOSAL, status: 'accepted' })
      },
    })
    await open({ list: 'proposals' }, <Count />)
    expect(await screen.findByText('Lou')).toBeTruthy()
    expect(count()).toBe('1')
    fireEvent.click(screen.getAllByRole('button', { name: /^Ajouter/ }).at(-1)!)
    expect(await screen.findByText('Tout est bon')).toBeTruthy()
    expect(count()).toBe('0')
    expect(calls.find((c) => c.route.endsWith('/accept'))?.body?.question).toMatchObject({
      answer: 'Africa',
      mediaUrl: PROPOSAL.mediaUrl,
      loudness: -3,
      duration: 200,
      fields: { artist: 'Toto' },
    })
    // Après l'ajout, la banque se relit : elle a le nouvel extrait
    expect(routes().filter((r) => r === 'GET /questions')).toHaveLength(2)
  })

  it('refuser attend : « Annuler » n’envoie rien ; déjà traitée ailleurs, on le dit', async () => {
    let list: unknown[] = pending
    mockServer({
      'GET /proposals': () => reply(200, list),
      'POST /proposals/p1/refuse': () => {
        list = []
        return reply(409, { error: 'Cette proposition est déjà traitée.' })
      },
    })
    await open({ list: 'proposals' })
    vi.useFakeTimers()
    try {
      const refuse = () =>
        fireEvent.click(screen.getAllByRole('button', { name: /^Refuser/ }).at(-1)!)
      refuse()
      expect(screen.queryByText('Lou')).toBeNull()
      act(() => undo()())
      await act(() => vi.advanceTimersByTimeAsync(20_000))
      expect(routes()).not.toContain('POST /proposals/p1/refuse')
      expect(names()).toEqual(['Africa'])
      refuse()
      await act(() => vi.advanceTimersByTimeAsync(20_000))
      expect(toast.error).toHaveBeenCalledWith('Cette proposition est déjà traitée.')
      expect(names()).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })
})
