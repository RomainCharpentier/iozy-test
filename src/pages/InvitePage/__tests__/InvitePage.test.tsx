/**
 * L'invitation (UX-01) : qui invite, avec qui, à quoi ; le nom au même endroit ; un
 * code inconnu garde la saisie et propose de réessayer.
 */
import { vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

const { loadRoomPreview } = vi.hoisted(() => ({ loadRoomPreview: vi.fn() }))

vi.mock('@/services/roomService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/roomService')>()
  return { ...actual, loadRoomPreview }
})
vi.mock('@/services/categoryService', () => ({
  loadCategories: () => Promise.resolve([{ id: 'animes', name: 'Animes' }]),
}))
vi.mock('@/api/bank', () => ({ bankApi: { summary: () => Promise.resolve(null) } }))
vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import InvitePage from '@/pages/InvitePage/InvitePage'
import { AccountProvider } from '@/lib/account/GameAccount'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import { settingsService } from '@/services/settingsService'

let lastState: ReturnType<typeof useGameState>['gameState'] = null

function Salon() {
  const { gameState } = useGameState()
  lastState = gameState
  const navigate = useNavigate()
  return (
    <>
      <p data-testid="where">{useLocation().pathname}</p>
      <button onClick={() => navigate(-1)}>Retour</button>
    </>
  )
}

function renderInvite(code = 'K7QF2M') {
  return render(
    <GameProvider>
      <MemoryRouter initialEntries={[`/rejoindre/${code}`]}>
        <Routes>
          <Route path="/rejoindre/:code" element={<InvitePage />} />
          <Route path="/salon/:code" element={<Salon />} />
        </Routes>
      </MemoryRouter>
    </GameProvider>
  )
}

const preview = (over = {}) => ({
  status: 'ok',
  preview: {
    code: 'K7QF2M',
    phase: 'waiting',
    host: { name: 'Romain', avatar: '🎸' },
    players: [
      { name: 'Romain', avatar: '🎸', isHost: true },
      { name: 'Léa', avatar: '🎧', isHost: false },
      { name: 'Hugo', avatar: '🎮', isHost: false },
      { name: 'Inès', avatar: '🎤', isHost: false },
    ],
    questionIndex: null,
    totalQuestions: null,
    settings: { categories: ['animes'], defaultTimeLimit: 20, questionCount: 10, rules: null },
    ...over,
  },
})

beforeEach(() => {
  vi.clearAllMocks()
  lastState = null
  settingsService.updateSetting('username', '')
})

describe('Invitation', () => {
  it('dit qui invite, avec qui et à quoi', async () => {
    loadRoomPreview.mockResolvedValue(preview())
    renderInvite()
    expect(
      await screen.findByRole('heading', { name: 'Romain t’invite à un blindtest' })
    ).toBeTruthy()
    for (const name of ['Romain', 'Léa', 'Hugo']) expect(screen.getByText(name)).toBeTruthy()
    expect(screen.getByText(/4 joueurs/)).toBeTruthy()
    expect(await screen.findByText(/10 extraits/)).toBeTruthy()
  })

  it('montre les têtes des chibis, pas les emojis des joueurs (P2-11)', async () => {
    loadRoomPreview.mockResolvedValue(preview())
    renderInvite()
    await screen.findByRole('heading', { name: 'Romain t’invite à un blindtest' })
    expect(screen.queryByText('🎸')).toBeNull()
    expect(screen.queryByText('🎮')).toBeNull()
  })

  it('le nom au même endroit, puis le salon en invité', async () => {
    loadRoomPreview.mockResolvedValue(preview())
    renderInvite()
    const field = await screen.findByRole('textbox', { name: 'Ton nom de joueur' })
    fireEvent.click(screen.getByRole('button', { name: /Entrer dans le salon/ }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.change(field, { target: { value: 'Zoé' } })
    fireEvent.click(screen.getByRole('button', { name: /Entrer dans le salon/ }))
    expect((await screen.findByTestId('where')).textContent).toBe('/salon/K7QF2M')
    expect(lastState?.role).toBe('guest')
    expect(lastState?.playerName).toBe('Zoé')
  })

  describe('avec un compte créé sur place', () => {
    afterEach(() => vi.restoreAllMocks())

    it('nom repris, personnage choisi, puis le salon sans repasser par l’invitation', async () => {
      loadRoomPreview.mockResolvedValue(preview())
      const look = {
        bg: 'aucun',
        frame: 'aucun',
        title: null,
        chibi: { avatar: 'pulsar', palette: 'origin' },
      }
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const signed = String(input).endsWith('/signup')
        const account = signed ? { pseudo: 'Zoé', avatar: '🎸', createdAt: 'x', look } : null
        return new Response(JSON.stringify({ account }), { status: signed ? 201 : 200 })
      })
      render(
        <AccountProvider>
          <GameProvider>
            <MemoryRouter initialEntries={['/rejoindre/K7QF2M']}>
              <Routes>
                <Route path="/rejoindre/:code" element={<InvitePage />} />
                <Route path="/salon/:code" element={<Salon />} />
              </Routes>
            </MemoryRouter>
          </GameProvider>
        </AccountProvider>
      )
      fireEvent.change(await screen.findByLabelText('Ton nom de joueur'), {
        target: { value: 'Zoé' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))
      expect((screen.getByLabelText('Pseudo') as HTMLInputElement).value).toBe('Zoé')
      fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'motdepasse1' } })
      fireEvent.submit(screen.getByTestId('account-form'))
      await screen.findByTestId('arrival')
      fireEvent.click(screen.getByRole('button', { name: 'Jouer' }))
      expect((await screen.findByTestId('where')).textContent).toBe('/salon/K7QF2M')
      expect(lastState?.playerName).toBe('Zoé')
    })
  })

  it('« Retour » du navigateur ne sort pas du salon où l’on joue', async () => {
    loadRoomPreview.mockResolvedValue(preview())
    renderInvite()
    const field = await screen.findByRole('textbox')
    fireEvent.change(field, { target: { value: 'Zoé' } })
    fireEvent.click(screen.getByRole('button', { name: /Entrer dans le salon/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Retour' }))
    expect((await screen.findByTestId('where')).textContent).toBe('/salon/K7QF2M')
  })

  it('partie commencée : on entre, sans les points des extraits passés', async () => {
    loadRoomPreview.mockResolvedValue(
      preview({ phase: 'playing', questionIndex: 3, totalQuestions: 10 })
    )
    renderInvite()
    expect(await screen.findByText(/La partie a commencé \(extrait 4 sur 10\)/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Entrer dans la partie/ })).toBeTruthy()
  })

  it('code inconnu : la saisie reste, on réessaie', async () => {
    loadRoomPreview.mockResolvedValue({ status: 'not-found' })
    renderInvite('K7QF2N')
    expect(
      await screen.findByRole('heading', { name: 'Aucun salon avec le code K7QF2N' })
    ).toBeTruthy()
    const field = screen.getByRole('textbox', { name: 'Code du salon' }) as HTMLInputElement
    expect(field.value).toBe('K7QF2N')
    loadRoomPreview.mockResolvedValue(preview())
    fireEvent.change(field, { target: { value: 'k7qf2m' } })
    fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }))
    expect(
      await screen.findByRole('heading', { name: 'Romain t’invite à un blindtest' })
    ).toBeTruthy()
    expect(loadRoomPreview).toHaveBeenLastCalledWith('K7QF2M')
  })
})
