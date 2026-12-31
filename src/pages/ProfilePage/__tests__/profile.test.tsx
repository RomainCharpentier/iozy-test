/**
 * Profil : sans compte, le formulaire ; création d'un compte, erreurs du serveur ; connecté,
 * la carte et sa vue d'ensemble, « Personnaliser » (la scène et les pièces),
 * les paquets. Le serveur est simulé (fetch) : jamais de réseau.
 */
import { vi, afterEach, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'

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

const Where = () => <p data-testid="where">{useLocation().pathname}</p>

async function renderProfile(entry: string | { pathname: string; state: object } = '/') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AccountProvider>
        <ProfilePage />
        <Where />
      </AccountProvider>
    </MemoryRouter>
  )
  await screen.findByRole('heading', { level: 1 })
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

  it('sans compte : le formulaire, et ses soirées à portée ; rien à composer', async () => {
    const fetchMock = mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
    })
    await renderProfile()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Créer un compte')
    expect(screen.getByRole('link', { name: 'Mes soirées' }).getAttribute('href')).toBe(
      '/profil?onglet=parties'
    )
    // L'œil montre le mot de passe
    const password = screen.getByLabelText('Mot de passe') as HTMLInputElement
    expect(password.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Montrer le mot de passe' }))
    expect(password.type).toBe('text')
    expect(screen.queryByTestId('wardrobe')).toBeNull()
    expect(screen.queryByTestId('packs')).toBeNull()
    expect(screen.queryByRole('button', { name: /Personnaliser/ })).toBeNull()
    expect(screen.getByTestId('account-form')).toBeTruthy()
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
    expect((await screen.findByTestId('account-error-password')).textContent).toMatch(/au moins 8/)
    expect(passwordInput(form).getAttribute('aria-invalid')).toBe('true')
    expect(passwordInput(form).getAttribute('aria-describedby')).toMatch(/profile-password-error/)

    fireEvent.change(passwordInput(form), { target: { value: 'motdepasse1' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    await waitFor(() => expect(screen.queryByTestId('account-form')).toBeNull())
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

  it('« Connexion » ouvre l’onglet de qui a déjà un compte', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
    })
    await renderProfile({ pathname: '/profil', state: { login: true } })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Se connecter')
  })

  it('pseudo pris : l’erreur sous le pseudo, le mot de passe gardé', async () => {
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
    expect((await screen.findByTestId('account-error-pseudo')).textContent).toBe(
      'Ce pseudo est déjà pris.'
    )
    expect(pseudoInput(form).getAttribute('aria-invalid')).toBe('true')
    expect(pseudoInput(form).getAttribute('aria-describedby')).toBe('profile-pseudo-error')
    expect(screen.queryByTestId('account-error-password')).toBeNull()
    expect(passwordInput(form).value).toBe('motdepasse1')
  })

  it('formulaire vide : toutes les erreurs d’un coup, chacune sous son champ', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
    })
    await renderProfile()
    const form = screen.getByTestId('account-form')
    fireEvent.change(pseudoInput(form), { target: { value: '' } })
    fireEvent.submit(form)
    expect((await screen.findByTestId('account-error-pseudo')).textContent).toMatch(/pseudo/)
    expect(screen.getByTestId('account-error-password').textContent).toMatch(/au moins 8/)
    // L'état choisi des onglets est neutre (pas la pastille rose du kit)
    const chosen = screen.getByRole('tab', { name: 'Créer un compte' })
    expect(chosen.getAttribute('aria-selected')).toBe('true')
    expect(chosen.className).not.toMatch(/chipActive/)
  })

  it('connexion ratée : l’erreur sous le formulaire, le mot de passe vidé', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
      if (url.endsWith('/api/account/login'))
        return reply(401, { error: 'Pseudo ou mot de passe incorrect.' })
    })
    await renderProfile()
    fireEvent.click(screen.getByRole('tab', { name: 'J’ai déjà un compte' }))
    const form = screen.getByTestId('account-form')
    fireEvent.change(pseudoInput(form), { target: { value: 'Léa' } })
    fireEvent.change(passwordInput(form), { target: { value: 'motdepasse1' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    expect((await screen.findByTestId('account-error')).textContent).toBe(
      'Pseudo ou mot de passe incorrect.'
    )
    expect(passwordInput(form).value).toBe('')
  })

  it('connecté : le pseudo en titre ; « Se déconnecter » est passé aux Réglages', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me'))
        return reply(200, { account: { pseudo: 'Léa', avatar: '🎸', createdAt: 'x' } })
    })
    await renderProfile()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Léa')
    expect(screen.queryByLabelText('Pseudo')).toBeNull()
    expect(screen.queryByRole('button', { name: /Se déconnecter/ })).toBeNull()
  })
})

describe('Profil : la cabine', () => {
  const LOOK = {
    bg: 'aucun',
    frame: 'aucun',
    effect: 'aucun',
    title: 'aucun',
    chibi: null,
  }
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
      effect: [
        item('aucun', 'Aucun'),
        item('halo', 'Halo', true, { rarity: 'commune', price: 60 }),
        item('prisme', 'Prisme', false, { rarity: 'mythique', price: 1000 }),
      ],
      title: [item('aucun', 'Aucun'), item('premiere-partie', 'Première partie')],
    },
    chibi: CHIBI_CATALOG,
    look: LOOK,
    packs: { earned: 3, opened: 1, available: 2 },
    shards: 50,
    rules: {
      odds: { commune: 70, rare: 24, legendaire: 5, mythique: 1 },
      shards: { commune: 15, rare: 40, legendaire: 120, mythique: 300 },
      prices: { commune: 60, rare: 120, legendaire: 400, mythique: 1000 },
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
      title: null,
      chibi: { avatar: 'pulsar', palette: 'origin' },
    },
  }

  /** Le compte de Léa ; un PATCH renvoie le compte avec le look demandé, que la progression reprend */
  function serve(progress: object, extra: Route = () => undefined) {
    let account = ACCOUNT
    return mockServer((url, init) => {
      const more = extra(url, init)
      if (more) return more
      // comme le serveur : la progression relue montre ce qui est porté
      if (url.endsWith('/api/account/progress')) {
        const worn = Object.fromEntries(
          Object.entries(account.look).filter(([, v]) => v !== null && v !== 'aucun')
        )
        return reply(200, { ...progress, look: { ...LOOK, ...worn } })
      }
      if (url.endsWith('/api/account/me') && init?.method === 'PATCH') {
        account = { ...account, look: { ...account.look, ...JSON.parse(String(init.body)).look } }
        return reply(200, { account })
      }
      if (url.endsWith('/api/account/me')) return reply(200, { account })
    })
  }
  /** « Personnaliser » : l'inventaire remplace la vue d'ensemble */
  const toCabine = async () =>
    fireEvent.click(await screen.findByRole('button', { name: /Personnaliser/ }))
  const patches = (fetchMock: ReturnType<typeof mockServer>) =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'PATCH')
      .map(([, init]) => JSON.parse(String(init?.body)))

  afterEach(() => {
    vi.restoreAllMocks()
    settingsService.resetSettings()
  })

  it('inscrit depuis une invitation : choisit son personnage, puis « Jouer » y ramène', async () => {
    const fetchMock = serve(PROGRESS, (url, init) => {
      if (url.endsWith('/api/account/me') && init?.method !== 'PATCH')
        return reply(200, { account: null })
      if (url.endsWith('/api/account/signup')) return reply(201, { account: ACCOUNT })
    })
    await renderProfile({ pathname: '/profil', state: { from: '/rejoindre/K7QF2M' } })
    const form = screen.getByTestId('account-form')
    fireEvent.change(pseudoInput(form), { target: { value: 'Léa' } })
    fireEvent.change(passwordInput(form), { target: { value: 'motdepasse1' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    await screen.findByTestId('arrival')
    expect(document.activeElement?.textContent).toBe('Bienvenue Léa !')
    // Le trio de départ, pas les autres
    const names = screen.getAllByRole('button', { pressed: false }).map((x) => x.textContent)
    expect(names).toEqual(['Groove', 'Orbit-7'])
    fireEvent.click(screen.getByRole('button', { name: 'Groove' }))
    expect(patches(fetchMock)).toEqual([])
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Jouer' }))
    })
    expect(patches(fetchMock)).toEqual([
      { look: { chibi: { avatar: 'groove', palette: 'origin' } } },
    ])
    expect(screen.getByTestId('where').textContent).toBe('/rejoindre/K7QF2M')
  })

  it('la carte, ses chiffres ; un fond pas tiré s’essaie, un fond à soi se porte d’un clic', async () => {
    const fetchMock = serve(PROGRESS)
    await renderProfile()
    expect((await screen.findByTestId('profile-level')).getAttribute('aria-label')).toBe(
      'Niveau 2, 50 sur 200 XP vers le niveau 3'
    )
    // La vue d'ensemble : chiffres, succès (l'autre dit ce qu'il faut faire)
    expect(screen.getByText('victoire').closest('div')?.textContent).toMatch(/1/)
    const medals = screen.getByTestId('profile-achievements')
    expect(within(medals).getByText('Première partie')).toBeTruthy()
    expect(within(medals).queryByText('Finir une partie.')).toBeNull()
    expect(within(medals).getByText('Champion')).toBeTruthy()
    expect(within(medals).getByText('Gagner 10 parties.')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Paquets 2/ })).toBeTruthy()

    await toCabine()
    expect((await screen.findByTestId('packs')).textContent).toMatch(/Paquets 2/)
    expect(screen.getByTestId('shards').textContent).toBe('50')

    // Pas encore tiré : il s'essaie, mais il manque des éclats ; rien ne part au compte
    fireEvent.click(screen.getByRole('button', { name: 'Fond' }))
    const bgs = screen.getByRole('group', { name: 'Fond' })
    // Le nom lu commence par le texte visible : nom, rareté, prix, puis l'état
    fireEvent.click(
      within(bgs).getByRole('button', { name: 'Cyan, rare, 120 éclats, pas encore tiré' })
    )
    expect(screen.getByRole('status').textContent).toMatch(/Essai : Cyan/)
    expect(screen.getByText(/Il te manque 70 éclats/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Revenir/ }))
    expect(screen.queryByText(/Essai :/)).toBeNull()

    expect(patches(fetchMock)).toEqual([])

    // À soi : un clic le porte, tout de suite (la tuile passe à « porté » avant la réponse)
    await act(async () => {
      fireEvent.click(within(bgs).getByRole('button', { name: 'Rose, à toi' }))
    })
    expect(patches(fetchMock)).toEqual([{ look: { bg: 'rose' } }])
    expect(within(bgs).getByRole('button', { name: 'Rose, porté' })).toBeTruthy()
    expect(screen.queryByText(/Essai :/)).toBeNull()

    // « Profil » revient à la carte
    fireEvent.click(screen.getByRole('button', { name: 'Profil' }))
    expect(screen.queryByTestId('wardrobe')).toBeNull()
    expect(screen.getByTestId('profile-achievements')).toBeTruthy()
  })

  it('effets : une pièce à soi se porte, une autre s’essaie', async () => {
    const fetchMock = serve(PROGRESS)
    await renderProfile()
    await toCabine()
    const cats = await screen.findByRole('group', { name: 'Pièces' })
    fireEvent.click(within(cats).getByRole('button', { name: /^Effet/ }))
    const effects = screen.getByRole('group', { name: 'Effet' })
    // Les chances sont repliées derrière « Chances et doublons »
    const odds = screen.getByText('Chances et doublons').closest('details')!
    expect(odds.open).toBe(false)
    expect(within(odds).getByText(/Mythique 1 %/)).toBeTruthy()

    fireEvent.click(
      within(effects).getByRole('button', {
        name: 'Prisme, mythique, 1000 éclats, pas encore tiré',
      })
    )
    expect(screen.getByRole('status').textContent).toMatch(/Essai : Prisme/)
    expect(patches(fetchMock)).toEqual([])

    await act(async () => {
      fireEvent.click(within(effects).getByRole('button', { name: 'Halo, commune, à toi' }))
    })
    expect(patches(fetchMock)).toEqual([{ look: { effect: 'halo' } }])
    expect(within(effects).getByRole('button', { name: 'Halo, commune, porté' })).toBeTruthy()

    // Plus de case « Accessoire » : les lunettes viennent avec des palettes (skins)
    expect(within(cats).queryByRole('button', { name: /^Accessoire/ })).toBeNull()
  })

  it('personnage pas encore gagné : s’essaie ; sa tenue se prend avec lui', async () => {
    const [pulsar, groove] = CHIBI_CATALOG
    const locked = {
      ...groove,
      palettes: [palette('origin', 'Origine', false, 'rare'), ...groove.palettes.slice(1)],
    }
    const rich = { ...PROGRESS, shards: 500, chibi: [pulsar, locked] }
    const bought: string[] = []
    const fetchMock = serve(rich, (url, init) => {
      if (!url.endsWith('/api/account/pieces/buy')) return
      bought.push(JSON.parse(String(init?.body)).id)
      return reply(200, { progress: rich })
    })
    await renderProfile()
    await toCabine()
    const heads = await screen.findByRole('group', { name: 'Personnage' })
    fireEvent.click(within(heads).getByRole('button', { name: /^Groove, rare/ }))
    expect(screen.getByText('Essai : Groove')).toBeTruthy()
    expect(patches(fetchMock)).toEqual([])
    const skins = await screen.findByRole('group', { name: 'Skins' })
    fireEvent.click(await within(skins).findByRole('button', { name: /^Lagon/ }))
    expect(screen.getByText('Essai : Groove, Lagon')).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^L’avoir pour/ }))
    })
    expect(bought).toEqual(['groove:origin', 'groove:lagon'])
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
    await toCabine()
    const heads = await screen.findByRole('group', { name: 'Personnage' })
    expect(within(heads).getByRole('button', { name: 'Pulsar' }).getAttribute('aria-pressed')).toBe(
      'true'
    )
    await act(async () => {
      fireEvent.click(within(heads).getByRole('button', { name: 'Groove' }))
    })
    expect(patches(fetchMock)[0]).toEqual({
      look: { chibi: { avatar: 'groove', palette: 'origin' } },
    })

    // Sans manifeste (rien ne le sert ici), toutes les palettes sont rangées en skins
    const palettes = await screen.findByRole('group', { name: 'Skins' })
    const lagon = 'Lagon, commune, 60 éclats, pas encore tiré'
    await waitFor(() => within(palettes).getByRole('button', { name: lagon }))
    fireEvent.click(within(palettes).getByRole('button', { name: lagon }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'L’avoir pour 60 éclats' }))
    })
    await waitFor(() =>
      expect(patches(fetchMock)[1]).toEqual({
        look: { chibi: { avatar: 'groove', palette: 'lagon' } },
      })
    )
  })

  it('ouvre un paquet : le sachet se déchire, les cartes se retournent une à une, la nouvelle pièce se porte', async () => {
    const PIECES = [
      { slot: 'effect', id: 'halo', label: 'Halo', rarity: 'commune', isNew: false, shards: 15 },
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
    const fetchMock = serve(PROGRESS, (url, init) => {
      if (url.endsWith('/api/account/packs/open') && init?.method === 'POST')
        return reply(200, {
          pieces: PIECES,
          progress: { ...PROGRESS, shards: 65, packs: { earned: 3, opened: 2, available: 1 } },
        })
    })
    await renderProfile()
    await toCabine()
    await screen.findByTestId('packs')
    await act(async () => {
      fireEvent.click(screen.getByTestId('packs'))
    })
    const dialog = await screen.findByTestId('pack-opening')
    expect(screen.getByTestId('shards').textContent).toBe('65')
    // Le sachet se déchire, puis une carte à la fois : la retourner, passer à la suivante
    const press = async (testId: string, label: string) => {
      await waitFor(
        () => expect(within(dialog).getByTestId(testId).getAttribute('aria-label')).toBe(label),
        { timeout: 3000 }
      )
      fireEvent.click(within(dialog).getByTestId(testId))
    }
    await press('pack-seal', 'Ouvrir le paquet')
    await press('pack-card', 'Retourner la carte')
    await waitFor(() =>
      expect(within(dialog).getByText(/^Effet Halo, Commune, doublon/)).toBeTruthy()
    )
    await press('pack-card', 'Continuer')
    await press('pack-card', 'Retourner la carte')
    await waitFor(() =>
      expect(within(dialog).getByText('Skin de Pulsar Néon, Rare, nouveau')).toBeTruthy()
    )
    expect(within(dialog).queryByRole('button', { name: /Porter/ })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tout retourner' }))
    // Les trois côte à côte, et le focus les suit
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(3)
    expect(document.activeElement).toBe(within(dialog).getByRole('list'))
    expect(within(dialog).getByText(/\+15 pour toi/)).toBeTruthy()
    expect(within(dialog).getByText('Skin de Pulsar')).toBeTruthy()
    expect(within(dialog).getByText('Effet')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: /Ouvrir le suivant \(1\)/ })).toBeTruthy()

    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Porter Cyan' }))
    })
    await waitFor(() => expect(screen.queryByTestId('pack-opening')).toBeNull())
    expect(patches(fetchMock)).toEqual([{ look: { bg: 'cyan' } }])
  })

  it('fermer le paquet avant de l’ouvrir montre d’abord les pièces (déjà tirées)', async () => {
    const PIECES = [
      { slot: 'effect', id: 'halo', label: 'Halo', rarity: 'commune', isNew: false, shards: 15 },
      { slot: 'bg', id: 'cyan', label: 'Cyan', rarity: 'rare', isNew: true, shards: 0 },
    ]
    serve(PROGRESS, (url, init) => {
      if (url.endsWith('/api/account/packs/open') && init?.method === 'POST')
        return reply(200, {
          pieces: PIECES,
          progress: { ...PROGRESS, packs: { earned: 3, opened: 2, available: 1 } },
        })
    })
    await renderProfile()
    await toCabine()
    await screen.findByTestId('packs')
    await act(async () => {
      fireEvent.click(screen.getByTestId('packs'))
    })
    const dialog = await screen.findByTestId('pack-opening')
    expect(within(dialog).getByTestId('pack-seal')).toBeTruthy()

    // Fermer sans toucher le paquet : la fenêtre reste, les cartes sont retournées
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fermer' }))
    expect(screen.getByTestId('pack-opening')).toBeTruthy()
    expect(within(dialog).queryByTestId('pack-seal')).toBeNull()
    expect(within(dialog).queryByRole('button', { name: 'Retourner la carte' })).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Porter Cyan' })).toBeTruthy()

    // Échap aussi : une fois tout vu, la fenêtre se ferme
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('pack-opening')).toBeNull())
  })

  it('progression illisible : « Réessayer » la relit, au lieu de charger sans fin', async () => {
    let down = true
    serve(PROGRESS, (url) =>
      down && url.endsWith('/api/account/progress') ? reply(500, { error: 'panne' }) : undefined
    )
    await renderProfile()
    const retry = await screen.findByRole('button', { name: 'Réessayer' })
    down = false
    fireEvent.click(retry)
    expect(await screen.findByRole('button', { name: /Personnaliser/ })).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Chargement…')).toBeNull())
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
  })

  it('aucun paquet : pas de bouton « Paquets », ni sur la scène ni sur la carte', async () => {
    serve({ ...PROGRESS, packs: { earned: 1, opened: 1, available: 0 } })
    await renderProfile()
    await toCabine()
    expect(await screen.findByTestId('shards')).toBeTruthy()
    expect(screen.queryByTestId('packs')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Profil' }))
    expect(screen.queryByRole('button', { name: /Paquets/ })).toBeNull()
  })

  it('sans compte : pas de niveau, le formulaire de compte', async () => {
    mockServer((url) =>
      url.endsWith('/api/account/me') ? reply(200, { account: null }) : undefined
    )
    await renderProfile()
    expect(screen.getByTestId('account-form')).toBeTruthy()
    expect(screen.queryByTestId('profile-level')).toBeNull()
  })
})
