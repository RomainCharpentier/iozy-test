/**
 * Profil : avatar « Invité » sans compte (rien à composer), création d'un compte, erreurs
 * du serveur, déconnexion. Le serveur est simulé (fetch) : jamais de réseau.
 */
import { vi, afterEach, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/utils/sounds', () => ({
  soundManager: {
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
    playClick: vi.fn(),
    playSuccess: vi.fn(),
  },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import ProfilePage from '@/pages/ProfilePage/ProfilePage'
import { AccountProvider } from '@/lib/account/GameAccount'
import { settingsService } from '@/services/settingsService'

function reply(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  } as unknown as Response
}

type Route = (url: string, init?: RequestInit) => Response | undefined

function mockServer(route: Route) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input)
    if (url.includes('/api/evenings/mine')) return reply(200, { evenings: [] })
    return route(url, init) ?? reply(404, { error: 'inconnu' })
  })
}

async function renderProfile() {
  render(
    <MemoryRouter>
      <AccountProvider>
        <ProfilePage />
      </AccountProvider>
    </MemoryRouter>
  )
  await screen.findByTestId('profile-status')
}

const pseudoInput = (form: HTMLElement) =>
  form.querySelector('input[autocomplete="username"]') as HTMLInputElement
const passwordInput = (form: HTMLElement) =>
  form.querySelector('input[type="password"]') as HTMLInputElement

const item = (id: string, label: string, unlocked = true, extra: object = {}) => ({
  id,
  label,
  unlocked,
  rarity: null,
  price: null,
  ...extra,
})
const palette = (id: string, name: string, unlocked: boolean, rarity: string | null = null) => ({
  id,
  name,
  unlocked,
  rarity,
  price: rarity === 'rare' ? 120 : rarity ? 60 : null,
})
const CHIBI_CATALOG = [
  {
    id: 'pulsar',
    name: 'Pulsar',
    palettes: [palette('origin', 'Origine', true), palette('neon', 'Néon', false, 'rare')],
  },
  {
    id: 'groove',
    name: 'Groove',
    palettes: [palette('origin', 'Origine', true), palette('lagon', 'Lagon', false, 'commune')],
  },
]

describe('Profil', () => {
  beforeEach(() => settingsService.resetSettings())
  afterEach(() => {
    vi.restoreAllMocks()
    settingsService.resetSettings()
  })

  it('sans compte : l’avatar « Invité », rien à composer', async () => {
    const fetchMock = mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
    })
    await renderProfile()
    expect(screen.getByTestId('profile-status').textContent).toMatch(/Invité/)
    expect(screen.queryByTestId('wardrobe')).toBeNull()
    expect(screen.queryByTestId('packs')).toBeNull()
    expect(screen.getByTestId('account-pitch').textContent).toMatch(/avatar « Invité »/)
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/api/account/progress'))).toBe(
      false
    )
    // Plus de section « Ton nom » : le nom se donne en entrant dans un salon
    expect(screen.queryByLabelText('Nom de joueur')).toBeNull()
  })

  it('crée un compte, puis le pseudo devient le nom de joueur', async () => {
    const fetchMock = mockServer((url, init) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
      if (url.endsWith('/api/account/signup')) {
        const body = JSON.parse(String(init?.body))
        return reply(201, { account: { pseudo: body.pseudo, avatar: body.avatar, createdAt: 'x' } })
      }
    })
    await renderProfile()
    const form = screen.getByTestId('account-form')
    fireEvent.change(pseudoInput(form), { target: { value: 'Léa' } })
    fireEvent.change(passwordInput(form), { target: { value: 'court' } })
    fireEvent.submit(form)
    expect((await screen.findByTestId('account-error')).textContent).toMatch(/au moins 8/)

    fireEvent.change(passwordInput(form), { target: { value: 'motdepasse1' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    await waitFor(() =>
      expect(screen.getByTestId('profile-status').textContent).toMatch(/Connecté/)
    )
    const signup = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/signup'))!
    expect(JSON.parse(String(signup[1]?.body))).toMatchObject({
      pseudo: 'Léa',
      password: 'motdepasse1',
    })
    expect(signup[1]?.credentials).toBe('include')
    expect(settingsService.getSetting('username')).toBe('Léa')
    expect(settingsService.getSetting('usernameFromAccount')).toBe(true)
    expect(screen.queryByTestId('account-form')).toBeNull()
  })

  it('affiche l’erreur du serveur (pseudo pris) et vide le mot de passe', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
      if (url.endsWith('/api/account/signup'))
        return reply(409, { error: 'Ce pseudo est déjà pris.', field: 'pseudo' })
    })
    await renderProfile()
    const form = screen.getByTestId('account-form')
    fireEvent.change(pseudoInput(form), { target: { value: 'Léa' } })
    fireEvent.change(passwordInput(form), { target: { value: 'motdepasse1' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    expect((await screen.findByTestId('account-error')).textContent).toBe(
      'Ce pseudo est déjà pris.'
    )
    expect(passwordInput(form).value).toBe('')
  })

  it('connecté : le pseudo en titre ; se déconnecter retire le nom du compte', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me'))
        return reply(200, { account: { pseudo: 'Léa', avatar: '🎸', createdAt: 'x' } })
      if (url.endsWith('/api/account/logout'))
        return { ok: true, status: 204, headers: new Headers() } as unknown as Response
    })
    await renderProfile()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Léa')
    expect(screen.queryByLabelText('Pseudo')).toBeNull()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Se déconnecter/ }))
    })
    await waitFor(() =>
      expect(screen.getByTestId('profile-status').textContent).toMatch(/Sans compte/)
    )
    expect(settingsService.getSetting('username')).toBe('')
  })
})

describe('Profil : la cabine', () => {
  const LOOK = { bg: 'aucun', frame: 'aucun', accessory: 'aucun', title: 'aucun', chibi: null }
  const PROGRESS = {
    level: 2,
    xp: 150,
    from: 100,
    to: 300,
    stats: { games: 3, wins: 1, podiums: 2, found: 7, bestMs: 1900 },
    achievements: [
      {
        id: 'premiere-partie',
        name: 'Première partie',
        description: 'Finir une partie.',
        unlockedAt: '2026-12-01T20:00:00Z',
      },
      { id: 'champion', name: 'Champion', description: 'Gagner 10 parties.', unlockedAt: null },
    ],
    catalog: {
      base: [],
      bg: [
        item('aucun', 'Aucun'),
        item('rose', 'Rose'),
        item('cyan', 'Cyan', false, { rarity: 'rare', price: 120 }),
      ],
      frame: [item('aucun', 'Aucun')],
      accessory: [item('aucun', 'Aucun')],
      title: [item('aucun', 'Aucun'), item('premiere-partie', 'Première partie')],
    },
    chibi: CHIBI_CATALOG,
    look: LOOK,
    packs: { earned: 3, opened: 1, available: 2 },
    shards: 50,
    rules: {
      odds: { commune: 70, rare: 25, legendaire: 5 },
      shards: { commune: 15, rare: 40, legendaire: 120 },
      prices: { commune: 60, rare: 120, legendaire: 400 },
    },
  }
  const ACCOUNT = {
    pseudo: 'Léa',
    avatar: '🎸',
    createdAt: 'x',
    level: 2,
    // sans choix, le serveur en tire un de l'id du compte
    look: {
      bg: 'aucun',
      frame: 'aucun',
      accessory: null,
      title: null,
      chibi: { avatar: 'pulsar', palette: 'origin' },
    },
  }

  /** Le compte de Léa ; un PATCH renvoie le compte avec le look demandé */
  function serve(progress: object, extra: Route = () => undefined) {
    let account = ACCOUNT
    return mockServer((url, init) => {
      const more = extra(url, init)
      if (more) return more
      if (url.endsWith('/api/account/progress')) return reply(200, progress)
      if (url.endsWith('/api/account/me') && init?.method === 'PATCH') {
        account = { ...account, look: { ...account.look, ...JSON.parse(String(init.body)).look } }
        return reply(200, { account })
      }
      if (url.endsWith('/api/account/me')) return reply(200, { account })
    })
  }
  const patches = (fetchMock: ReturnType<typeof mockServer>) =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'PATCH')
      .map(([, init]) => JSON.parse(String(init?.body)))

  afterEach(() => {
    vi.restoreAllMocks()
    settingsService.resetSettings()
  })

  it('niveau, onglets au clavier ; essayer un fond pas tiré, puis porter un fond à soi', async () => {
    const fetchMock = serve(PROGRESS)
    await renderProfile()
    expect((await screen.findByTestId('profile-level')).textContent).toBe('Niveau 2')
    expect(screen.getByText('50 / 200 XP vers le niveau 3')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Personnaliser' }).getAttribute('aria-selected')).toBe(
      'true'
    )
    expect((await screen.findByTestId('packs')).textContent).toMatch(/2 paquets à ouvrir/)
    expect(screen.getByTestId('shards').textContent).toBe('50')

    // Pas encore tiré : il s'essaie, mais il manque des éclats ; rien ne part au compte
    const bgs = screen.getByRole('group', { name: 'Fond' })
    fireEvent.click(within(bgs).getByRole('button', { name: 'Cyan, rare, pas encore tiré' }))
    expect(screen.getByRole('status').textContent).toMatch(/Essai : Cyan/)
    expect(screen.getByText(/Il te manque 70 éclats/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Revenir/ }))
    expect(screen.queryByText(/Essai :/)).toBeNull()

    fireEvent.click(within(bgs).getByRole('button', { name: 'Rose, à toi' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Porter Rose' }))
    })
    expect(patches(fetchMock)).toEqual([{ look: { bg: 'rose' } }])
    await waitFor(() => expect(screen.queryByText(/Essai :/)).toBeNull())

    fireEvent.click(screen.getByRole('tab', { name: 'Succès' }))
    expect(screen.getByText('1 sur 2')).toBeTruthy()
    // Clavier : les flèches passent d'un onglet à l'autre, en boucle
    const tablist = screen.getByRole('tablist', { name: 'Profil' })
    fireEvent.keyDown(tablist, { key: 'End' })
    expect(screen.getByRole('tab', { name: 'Mes parties' }).getAttribute('aria-selected')).toBe(
      'true'
    )
    fireEvent.keyDown(tablist, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'Personnaliser' }).getAttribute('aria-selected')).toBe(
      'true'
    )
  })

  it('chibi : un autre avatar se porte ; une palette pas tirée s’échange contre des éclats', async () => {
    const rich = { ...PROGRESS, shards: 150 }
    const fetchMock = serve(rich, (url, init) => {
      if (url.endsWith('/api/account/pieces/buy')) {
        expect(JSON.parse(String(init?.body))).toEqual({ slot: 'palette', id: 'groove:lagon' })
        return reply(200, { progress: { ...rich, shards: 90 } })
      }
    })
    await renderProfile()
    const cats = await screen.findByRole('group', { name: 'Pièces' })
    fireEvent.click(within(cats).getByRole('button', { name: /^Avatar/ }))
    const avatars = screen.getByRole('group', { name: 'Avatar' })
    expect(within(avatars).getByRole('button', { name: 'Pulsar, porté' })).toBeTruthy()
    fireEvent.click(within(avatars).getByRole('button', { name: 'Groove, à toi' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Porter Groove Origine' }))
    })
    expect(patches(fetchMock)[0]).toEqual({
      look: { chibi: { avatar: 'groove', palette: 'origin' } },
    })

    fireEvent.click(within(cats).getByRole('button', { name: /^Palette/ }))
    const palettes = await screen.findByRole('group', { name: 'Palette' })
    await waitFor(() =>
      within(palettes).getByRole('button', { name: 'Lagon, commune, pas encore tiré' })
    )
    fireEvent.click(
      within(palettes).getByRole('button', { name: 'Lagon, commune, pas encore tiré' })
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'L’avoir pour 60 éclats' }))
    })
    await waitFor(() =>
      expect(patches(fetchMock)[1]).toEqual({
        look: { chibi: { avatar: 'groove', palette: 'lagon' } },
      })
    )
  })

  it('ouvre un paquet : trois cartes, la nouvelle pièce s’essaie sur la scène', async () => {
    const PIECES = [
      { slot: 'bg', id: 'rose', label: 'Rose', rarity: 'commune', isNew: false, shards: 15 },
      {
        slot: 'palette',
        id: 'pulsar:neon',
        label: 'Néon',
        rarity: 'rare',
        isNew: true,
        shards: 0,
        avatar: 'pulsar',
        avatarName: 'Pulsar',
      },
      { slot: 'bg', id: 'cyan', label: 'Cyan', rarity: 'rare', isNew: true, shards: 0 },
    ]
    serve(PROGRESS, (url, init) => {
      if (url.endsWith('/api/account/packs/open') && init?.method === 'POST')
        return reply(200, {
          pieces: PIECES,
          progress: { ...PROGRESS, shards: 65, packs: { earned: 3, opened: 2, available: 1 } },
        })
    })
    await renderProfile()
    await screen.findByTestId('packs')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Ouvrir un paquet/ }))
    })
    const dialog = await screen.findByTestId('pack-opening')
    expect(within(dialog).getByText(/\+15 pour toi/)).toBeTruthy()
    expect(within(dialog).getByText('Palette de Pulsar')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: /Ouvrir le suivant \(1\)/ })).toBeTruthy()
    expect(screen.getByTestId('shards').textContent).toBe('65')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Essayer Néon' }))
    await waitFor(() => expect(screen.queryByTestId('pack-opening')).toBeNull())
    expect(screen.getByText(/Essai : Pulsar Néon/)).toBeTruthy()
  })

  it('sans compte : l’invitation dit ce qu’un compte apporte', async () => {
    mockServer((url) =>
      url.endsWith('/api/account/me') ? reply(200, { account: null }) : undefined
    )
    await renderProfile()
    expect(screen.getByTestId('account-pitch').textContent).toMatch(/paquets/)
    expect(screen.queryByTestId('profile-progress')).toBeNull()
  })
})
