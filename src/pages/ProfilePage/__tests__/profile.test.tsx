/**
 * Profil : personnage et nom sans compte (sur l'appareil), création d'un compte, erreurs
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
import { getLocalCharacter } from '@/utils/playerCharacter'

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
  ...(unlocked ? {} : { hint: 'Niveau 5' }),
  ...extra,
})
const CHARACTER_CATALOG = {
  skin: [item('peche', 'Pêche')],
  hair: [
    item('court', 'Courts'),
    item('long', 'Longs'),
    { ...item('pique', 'En pétard', false), hint: 'Succès « Éclair »' },
  ],
  hairColor: [item('chatain', 'Châtain'), { ...item('bleu', 'Bleu', false), hint: 'Niveau 3' }],
  eyes: [item('grands', 'Anime')],
  iris: [item('noisette', 'Noisette')],
  marks: [item('aucun', 'Aucun')],
  outfit: [item('sweat', 'Sweat à capuche')],
  cloth: [item('rose', 'Rose vif')],
  headwear: [item('aucun', 'Rien sur la tête')],
  glasses: [item('aucun', 'Sans lunettes')],
  companion: [item('aucun', 'Personne')],
  personality: [item('enjoue', 'Enjoué')],
  catchphrase: [item('trouve', 'Trouvé !'), item('yatta', 'Yatta !')],
}

const workshop = () => screen.getByTestId('character-workshop')
const openTab = (name: string) => fireEvent.click(within(workshop()).getByRole('tab', { name }))

describe('Profil', () => {
  beforeEach(() => settingsService.resetSettings())
  afterEach(() => {
    vi.restoreAllMocks()
    settingsService.resetSettings()
  })

  it('sans compte : le personnage et le nom restent sur l’appareil', async () => {
    mockServer((url) => {
      if (url.endsWith('/api/account/me')) return reply(200, { account: null })
      if (url.endsWith('/api/account/character-catalog'))
        return reply(200, { character: CHARACTER_CATALOG })
    })
    await renderProfile()
    expect(screen.getByTestId('profile-status').textContent).toMatch(/Sans compte/)
    // Plus d'emoji à choisir : seul le personnage représente le joueur
    expect(screen.queryByRole('radio', { name: 'Renard' })).toBeNull()
    await screen.findByTestId('character-workshop')
    openTab('Style')
    fireEvent.click(screen.getByRole('radio', { name: 'Yatta !' }))
    expect(screen.getByTestId('character-catchphrase').textContent).toBe('Yatta !')
    openTab('Cheveux')
    fireEvent.click(screen.getByRole('radio', { name: 'Longs' }))
    await act(async () => {
      fireEvent.click(within(workshop()).getByRole('button', { name: 'Enregistrer' }))
    })
    expect(getLocalCharacter()).toMatchObject({ hair: 'long', catchphrase: 'yatta' })
    const name = screen.getByLabelText('Nom de joueur')
    fireEvent.change(name, { target: { value: 'Romain' } })
    fireEvent.blur(name)
    expect(settingsService.getSetting('username')).toBe('Romain')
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

  it('connecté : le pseudo se modifie sur le compte ; se déconnecter retire le nom du compte', async () => {
    const fetchMock = mockServer((url, init) => {
      if (url.endsWith('/api/account/me') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body))
        return reply(200, { account: { pseudo: body.pseudo, avatar: '🎸', createdAt: 'x' } })
      }
      if (url.endsWith('/api/account/me'))
        return reply(200, { account: { pseudo: 'Léa', avatar: '🎸', createdAt: 'x' } })
      if (url.endsWith('/api/account/logout'))
        return { ok: true, status: 204, headers: new Headers() } as unknown as Response
    })
    await renderProfile()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Léa')
    fireEvent.change(screen.getByLabelText('Pseudo'), { target: { value: 'Léa B' } })
    await act(async () => {
      fireEvent.submit(screen.getByLabelText('Pseudo').closest('form')!)
    })
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')!
    expect(JSON.parse(String(patch[1]?.body))).toEqual({ pseudo: 'Léa B' })
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Léa B'))

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Se déconnecter/ }))
    })
    await waitFor(() =>
      expect(screen.getByTestId('profile-status').textContent).toMatch(/Sans compte/)
    )
    expect(settingsService.getSetting('username')).toBe('')
  })
})

describe('Profil : progression et atelier', () => {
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
      base: [
        item('🎸', 'Guitare', true, { emoji: '🎸' }),
        item('🐙', 'Pieuvre', false, { emoji: '🐙' }),
      ],
      bg: [item('aucun', 'Aucun'), item('rose', 'Rose'), item('cyan', 'Cyan', false)],
      frame: [item('aucun', 'Aucun')],
      accessory: [item('aucun', 'Aucun', true, { emoji: null })],
      title: [item('aucun', 'Aucun'), item('premiere-partie', 'Première partie')],
    },
    character: CHARACTER_CATALOG,
    look: { bg: 'aucun', frame: 'aucun', accessory: 'aucun', title: 'aucun', character: null },
  }

  afterEach(() => {
    vi.restoreAllMocks()
    settingsService.resetSettings()
  })

  it('niveau, succès, pièces verrouillées avec leur indice ; un fond part sur le compte', async () => {
    const account = { pseudo: 'Léa', avatar: '🎸', createdAt: 'x', level: 2, look: null }
    const fetchMock = mockServer((url, init) => {
      if (url.endsWith('/api/account/progress')) return reply(200, PROGRESS)
      if (url.endsWith('/api/account/me') && init?.method === 'PATCH') {
        return reply(200, {
          account: {
            ...account,
            look: { bg: 'rose', frame: 'aucun', accessory: null, title: null },
          },
        })
      }
      if (url.endsWith('/api/account/me')) return reply(200, { account })
    })
    await renderProfile()
    expect((await screen.findByTestId('profile-level')).textContent).toBe('Niveau 2')
    expect(screen.getByText('50 / 200 XP vers le niveau 3')).toBeTruthy()
    expect(screen.getByText('1 sur 2')).toBeTruthy()

    // Le décor est un onglet de l'atelier. Verrouillé : visible, avec l'indice, et un clic n'envoie rien
    await screen.findByTestId('character-workshop')
    openTab('Décor')
    const cyan = screen.getByRole('radio', { name: 'Cyan — Niveau 5' })
    expect(cyan.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(cyan)
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false)

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: 'Rose' }))
    })
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')!
    expect(JSON.parse(String(patch[1]?.body))).toEqual({ look: { bg: 'rose' } })
  })

  it('personnage : pièces verrouillées bloquées, prochain palier, « Enregistrer » l’envoie au compte', async () => {
    const account = { pseudo: 'Léa', avatar: '🎸', createdAt: 'x', level: 2, look: null }
    const character = {
      skin: 'peche',
      hair: 'long',
      hairColor: 'chatain',
      eyes: 'grands',
      iris: 'noisette',
      marks: 'aucun',
      outfit: 'sweat',
      cloth: 'rose',
      headwear: 'aucun',
      glasses: 'aucun',
      companion: 'aucun',
      personality: 'enjoue',
      catchphrase: 'trouve',
    }
    const fetchMock = mockServer((url, init) => {
      if (url.endsWith('/api/account/progress')) return reply(200, PROGRESS)
      if (url.endsWith('/api/account/me') && init?.method === 'PATCH') {
        return reply(200, {
          account: {
            ...account,
            look: { bg: 'aucun', frame: 'aucun', accessory: null, title: null, character },
          },
        })
      }
      if (url.endsWith('/api/account/me')) return reply(200, { account })
    })
    await renderProfile()
    await screen.findByTestId('character-workshop')
    expect(screen.getByTestId('character-next').textContent).toMatch(/niveau 3.*Bleu/)

    openTab('Cheveux')
    const spiky = screen.getByRole('radio', { name: 'En pétard — Succès « Éclair »' })
    expect(spiky.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(spiky)
    expect(spiky.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(screen.getByRole('radio', { name: 'Longs' }))
    await act(async () => {
      fireEvent.click(within(workshop()).getByRole('button', { name: 'Enregistrer' }))
    })
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')!
    expect(JSON.parse(String(patch[1]?.body)).look.character.hair).toBe('long')
    // Enregistré : rien à enregistrer de plus tant qu'on ne change rien
    await waitFor(() =>
      expect(
        within(workshop()).getByRole('button', { name: 'Enregistrer' }).hasAttribute('disabled')
      ).toBe(true)
    )
  })

  it('sans compte : l’invitation dit ce qu’un compte apporte', async () => {
    mockServer((url) =>
      url.endsWith('/api/account/me') ? reply(200, { account: null }) : undefined
    )
    await renderProfile()
    expect(screen.getByTestId('account-pitch').textContent).toMatch(/succès/)
    expect(screen.queryByTestId('profile-progress')).toBeNull()
  })
})
