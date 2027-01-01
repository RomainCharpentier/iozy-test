/**
 * Bibliothèque et propositions : chercher, filtrer, écouter une œuvre ; proposer un son (doublon
 * signalé, artiste d'une chanson), le retirer ; l'éditeur ajoute ou refuse, une fois. Serveur
 * simulé (fetch), lecteur YouTube remplacé.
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
vi.mock('@/components/editor/ExtractPreview', () => ({
  default: () => null,
  ExtractPlayer: ({ videoId }: { videoId: string }) => <div data-testid="player">{videoId}</div>,
}))
vi.mock('@/utils/youtube', async (original) => ({
  ...(await original<object>()),
  getYouTubeMetadata: vi.fn().mockResolvedValue({ title: 'Clip', videoId: '', thumbnailUrl: '' }),
  getYouTubeInfo: vi.fn().mockResolvedValue({ loudness: -3, duration: 200, videoYear: '2008' }),
}))

import LibraryPage, { forgetLibraryView } from '@/pages/LibraryPage/LibraryPage'
import ProposePage from '@/pages/LibraryPage/ProposePage'
import ProposalsPage from '@/pages/EditorPage/ProposalsPage'
import { AccountProvider } from '@/lib/account/GameAccount'
import { useProposalCount } from '@/lib/bank/proposalCount'
import type { Work } from '@/services/libraryService'

const reply = (status: number, body: unknown) =>
  ({
    ok: status < 300,
    status,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  }) as unknown as Response

const WORKS: Work[] = [
  {
    id: 'n',
    title: 'Naruto',
    categories: ['animes-openings', 'animes-endings'],
    sounds: [
      { video: 'naruto00001', start: 0, type: 'Opening', number: '1', song: 'R★O★C★K★S' },
      { video: 'naruto00002', start: 0, type: 'Ending', number: '1', song: 'Wind' },
    ],
  },
  {
    id: 'b',
    title: 'Beyoncé',
    artist: true,
    categories: ['chansons'],
    sounds: [
      { video: 'beyonce0001', start: 10, song: 'Déjà vu' },
      { video: 'beyonce0002', start: 0, song: 'Crazy in Love', with: ['Jay-Z'] },
      { video: 'beyonce0003', start: 0, song: 'Telephone', with: ['Lady Gaga'] },
    ],
  },
  {
    id: 's',
    title: 'Skyfall',
    year: '2012',
    categories: ['films'],
    sounds: [{ video: 'skyfall0001', start: 0 }],
  },
  {
    id: 'g',
    title: 'Lady Gaga',
    artist: true,
    categories: ['chansons'],
    sounds: [{ video: 'beyonce0003', start: 0, song: 'Telephone', with: ['Beyoncé'] }],
  },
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
    if (route === 'GET /library') return reply(200, WORKS)
    if (route === 'GET /proposals/mine') return reply(200, [])
    return reply(404, { error: 'inconnu' })
  })
}

async function open(page: React.ReactElement) {
  render(
    <MemoryRouter>
      <AccountProvider>{page}</AccountProvider>
    </MemoryRouter>
  )
  await act(async () => {})
}

const titles = () =>
  within(screen.getByTestId('library'))
    .getAllByRole('button')
    .map((card) => card.querySelector('b')?.textContent)

beforeEach(() => {
  localStorage.clear()
  forgetLibraryView()
  canEdit = true
})
afterEach(() => vi.restoreAllMocks())

describe('Bibliothèque', () => {
  it('une carte par œuvre ou par artiste ; cherche sans accent ni casse, dans le titre et le morceau', async () => {
    mockServer({}, false)
    await open(<LibraryPage />)
    await waitFor(() => expect(titles()).toEqual(['Naruto', 'Beyoncé', 'Skyfall', 'Lady Gaga']))
    // Le duo est sur deux cartes et compte une fois
    expect(screen.getByText('6 sons')).toBeTruthy()
    expect(screen.getByText('Telephone · avec Beyoncé')).toBeTruthy()
    expect(screen.getByText('2 sons')).toBeTruthy()
    expect(screen.getByText('Film · 2012')).toBeTruthy()

    const search = screen.getByRole('textbox')
    for (const [query, found] of [
      ['deja', 'Beyoncé'],
      ['BEYONCE', 'Beyoncé'],
      ['jay-z', 'Beyoncé'],
      ['gaga', 'Lady Gaga'],
      ['lady gaga', 'Lady Gaga'],
      ['gaga, beyonce', 'Beyoncé'],
      ['wind', 'Naruto'],
    ]) {
      fireEvent.change(search, { target: { value: query } })
      await waitFor(() => expect(titles()).toEqual([found]))
    }
    // Une chanson cherchée se montre elle-même, pas toutes celles de l'artiste
    fireEvent.change(search, { target: { value: 'crazy' } })
    expect(await screen.findByText('Crazy in Love · avec Jay-Z')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(await screen.findByText('Aucun son trouvé')).toBeTruthy()
  })

  it('filtre par univers, et dit quand le serveur ne répond pas', async () => {
    mockServer()
    await open(<LibraryPage />)
    await waitFor(() => expect(titles()).toHaveLength(4))
    fireEvent.click(screen.getByRole('radio', { name: 'Animes' }))
    expect(titles()).toEqual(['Naruto'])
  })

  it('une panne du serveur propose de réessayer', async () => {
    mockServer({ 'GET /library': () => reply(500, {}) })
    await open(<LibraryPage />)
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy()
  })

  it('ouvre une œuvre : un seul lecteur, qui passe d’un son à l’autre et part à la fermeture', async () => {
    mockServer()
    await open(<LibraryPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Naruto/ }))
    expect(screen.getByTestId('player').textContent).toContain('naruto00001')
    expect(screen.getByText('R★O★C★K★S - OP1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Wind - ED1/ }))
    expect(screen.getAllByTestId('player')).toHaveLength(1)
    expect(screen.getByTestId('player').textContent).toContain('naruto00002')
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByTestId('player')).toBeNull()
  })

  it('un éditeur y a ses outils, et corrige les sons de la banque', async () => {
    const wind = {
      id: 'w1',
      category: 'animes-endings',
      type: 'video',
      mediaUrl: 'https://www.youtube.com/watch?v=naruto00002',
      answer: 'Naruto',
    }
    mockServer({ 'GET /questions': () => reply(200, { 'animes-endings': [wind] }) })
    await open(<LibraryPage />)
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
    expect(href('Thèmes')).toBe('/editeur/themes')
    expect(href('Propositions')).toBe('/editeur/propositions')
    expect(href('Importer')).toBe('/editeur/importer')
    expect(screen.queryByRole('link', { name: 'Proposer un son' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: /^Naruto/ }))
    expect(
      screen.getAllByTitle('Modifier').filter((b) => b.closest('dialog, [role=dialog]'))
    ).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /^Wind - ED1/ }))
    expect(screen.getByLabelText<HTMLInputElement>('Réponse').value).toBe('Naruto')
  })

  it('un joueur propose un son, sans aucun outil d’éditeur', async () => {
    canEdit = false
    mockServer()
    await open(<LibraryPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Naruto/ }))
    expect(screen.queryByRole('button', { name: /Modifier/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.getByRole('link', { name: 'Proposer un son' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Thèmes|Propositions|Importer/ })).toBeNull()
  })
})

describe('Proposer un son', () => {
  const fill = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  const submit = () => screen.getByRole('button', { name: 'Proposer' })

  it('sans compte : la connexion, rien d’autre', async () => {
    mockServer({}, false)
    await open(<ProposePage />)
    expect(screen.getByRole('link', { name: 'Connexion' })).toBeTruthy()
    expect(screen.queryByLabelText('Lien YouTube')).toBeNull()
  })

  it('signale une vidéo déjà là, puis envoie une chanson avec son artiste ; on la retire', async () => {
    mockServer({
      'POST /proposals/mine': () => reply(201, PROPOSAL),
      'DELETE /proposals/mine/p1': () => reply(204, undefined),
    })
    await open(<ProposePage />)
    fill('Lien YouTube', 'https://youtu.be/skyfall0001?si=abc')
    expect(screen.getByRole('alert').textContent).toContain('déjà dans la bibliothèque')
    fill('Lien YouTube', 'https://m.youtube.com/watch?v=africa00001')
    expect(screen.queryByRole('alert')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Chansons' }))
    fill('Titre', 'Africa')
    expect((submit() as HTMLButtonElement).disabled).toBe(true)
    fill('Artiste', 'Toto')
    fireEvent.click(submit())
    const mine = await screen.findByTestId('proposal')
    expect(mine.textContent).toContain('En attente')
    expect(calls.find((c) => c.route === 'POST /proposals/mine')?.body).toEqual({
      mediaUrl: 'https://m.youtube.com/watch?v=africa00001',
      answer: 'Africa',
      category: 'chansons',
      artist: 'Toto',
    })
    fireEvent.click(within(mine).getByRole('button', { name: 'Retirer « Africa »' }))
    await waitFor(() => expect(screen.queryByTestId('proposal')).toBeNull())
  })
})

describe('Propositions (éditeur)', () => {
  const Count = () => <output data-testid="count">{useProposalCount()}</output>
  const pending = [{ ...PROPOSAL, author: { pseudo: 'Lou', look: null } }]

  it('ajoute telle quelle, avec ce que YouTube en dit ; le nombre en attente suit', async () => {
    mockServer({
      'GET /proposals': () => reply(200, pending),
      'POST /proposals/p1/accept': () => reply(200, { ...PROPOSAL, status: 'accepted' }),
    })
    await open(
      <>
        <ProposalsPage />
        <Count />
      </>
    )
    expect((await screen.findByTestId('pending-proposal')).textContent).toContain('Lou')
    expect(screen.getByTestId('count').textContent).toContain('1')
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter « Africa »' }))
    expect(await screen.findByText('Aucune proposition')).toBeTruthy()
    expect(screen.getByTestId('count').textContent).toContain('0')
    expect(calls.find((c) => c.route.endsWith('/accept'))?.body?.question).toMatchObject({
      answer: 'Africa',
      mediaUrl: PROPOSAL.mediaUrl,
      loudness: -3,
      fields: { artist: 'Toto' },
    })
    // L'année du clip n'est pas celle du titre : jamais écrite sans être vue
    expect(JSON.stringify(calls)).not.toContain('2008')
  })

  it('déjà traitée par un autre éditeur : le dit et relit la liste', async () => {
    let list: unknown[] = pending
    mockServer({
      'GET /proposals': () => reply(200, list),
      'POST /proposals/p1/refuse': () => {
        list = []
        return reply(409, { error: 'Cette proposition est déjà traitée.' })
      },
    })
    await open(<ProposalsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Refuser « Africa »' }))
    expect(await screen.findByText('Aucune proposition')).toBeTruthy()
    expect(toast.error).toHaveBeenCalledWith('Cette proposition est déjà traitée.')
    expect(routes().filter((r) => r === 'GET /proposals')).toHaveLength(2)
  })
})
