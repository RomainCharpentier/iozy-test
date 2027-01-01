/**
 * La page Amis : demandes reçues (accepter, refuser), rejoindre ou inviter, retirer après accord ;
 * sans compte, la connexion et les soirées de l'appareil. Les amis se lisent pour tout le site,
 * jamais pendant une partie. Serveur simulé (fetch).
 */
import { vi, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}))
vi.mock('sonner', () => ({ toast }))
vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import FriendsPage from '@/pages/FriendsPage/FriendsPage'
import { AccountProvider } from '@/lib/account/GameAccount'
import { FriendsProvider } from '@/lib/account/Friends'
import { useNavBadges } from '@/components/layout/useNavBadges'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import type { Friend, FriendsView } from '@/services/accountService'

const reply = (status: number, body: unknown) =>
  ({
    ok: status < 300,
    status,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  }) as unknown as Response

const friend = (pseudo: string, extra: Partial<Friend> = {}): Friend => ({
  pseudo,
  look: null,
  level: 3,
  mutual: true,
  room: null,
  invited: false,
  ...extra,
})
const room = { code: 'ABCDEF', phase: 'waiting' as const, players: 2, full: false }

let calls: string[] = []
function mockServer(view: FriendsView | null, signedIn = true) {
  calls = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = decodeURIComponent(String(input)).replace(/^.*\/api/, '')
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    if (url === '/account/me') {
      return reply(200, {
        account: signedIn ? { pseudo: 'Nova', avatar: '', createdAt: 'x', level: 4 } : null,
      })
    }
    if (url.startsWith('/evenings/mine')) return reply(200, { evenings: [] })
    if (url.startsWith('/account/friends')) return view ? reply(200, view) : reply(500, {})
    return reply(404, { error: 'inconnu' })
  })
}

let game: ReturnType<typeof useGameState>
let go: ReturnType<typeof useNavigate>
function Probe() {
  game = useGameState()
  go = useNavigate()
  const badges = useNavBadges()
  return (
    <p data-testid="probe">
      {useLocation().pathname} {badges['/amis']}
    </p>
  )
}

async function show(entry = '/amis') {
  render(
    <GameProvider>
      <MemoryRouter initialEntries={[entry]}>
        <AccountProvider>
          <FriendsProvider>
            <FriendsPage />
            <Probe />
          </FriendsProvider>
        </AccountProvider>
      </MemoryRouter>
    </GameProvider>
  )
  await screen.findByRole('heading', { level: 1, name: 'Amis' })
}

const reads = () => calls.filter((c) => c === 'GET /account/friends').length

describe('Amis', () => {
  beforeEach(() => toast.mockClear())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('montre les demandes puis les amis ; accepte, refuse, et compte les demandes au menu', async () => {
    mockServer({
      friends: [friend('Lou', { room }), friend('Max'), friend('Zoe', { mutual: false })],
      requests: [{ pseudo: 'Sam', look: null, level: 1 }],
    })
    await show()
    const request = await screen.findByTestId('friend-request')
    expect(within(request).getByText('Veut être ton ami')).toBeTruthy()
    expect(
      screen.getAllByTestId('friend').map((li) => li.querySelector('small')?.textContent)
    ).toEqual(['Dans son salon · 2 joueurs', 'Niveau 3', 'Demande envoyée'])
    expect(screen.getByTestId('probe').textContent).toBe('/amis 1')
    expect(screen.getByRole('button', { name: 'Inviter Max' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Inviter Zoe' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Refuser Sam' }))
    await waitFor(() => expect(calls).toContain('DELETE /account/friends/Sam'))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Accepter Sam' }).hasAttribute('disabled')).toBe(
        false
      )
    )
    fireEvent.click(screen.getByRole('button', { name: 'Accepter Sam' }))
    await waitFor(() => expect(calls).toContain('POST /account/friends'))

    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre Lou' }))
    expect(screen.getByTestId('probe').textContent).toContain('/rejoindre/ABCDEF')
  })

  it('retire un ami seulement après accord', async () => {
    mockServer({ friends: [friend('Max')], requests: [] })
    await show()
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer Max' }))
    expect(calls.some((c) => c.startsWith('DELETE'))).toBe(false)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer' }))
    await waitFor(() => expect(calls).toContain('DELETE /account/friends/Max'))
  })

  it('un ami retiré ne revient pas d’une lecture partie avant', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mockServer({ friends: [friend('Max')], requests: [] })
    await show()
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer Max' }))
    let late = (_reply: Response) => {}
    vi.mocked(globalThis.fetch).mockImplementation(async (_input, init) =>
      init?.method === 'DELETE'
        ? reply(200, { friends: [], requests: [] })
        : new Promise<Response>((resolve) => (late = resolve))
    )
    await act(() => vi.advanceTimersByTimeAsync(10_500))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer' }))
    expect(await screen.findByText('Pas encore d’ami')).toBeTruthy()
    await act(async () => late(reply(200, { friends: [friend('Max')], requests: [] })))
    expect(screen.queryByTestId('friend')).toBeNull()
  })

  it('sans compte : la connexion et les soirées de l’appareil, aucun ami demandé au serveur', async () => {
    mockServer(null, false)
    await show()
    expect(screen.getByRole('link', { name: 'Connexion' }).getAttribute('href')).toBe('/profil')
    expect(screen.queryByLabelText('Pseudo d’un ami')).toBeNull()
    expect(await screen.findByText('Pas encore de partie')).toBeTruthy()
    expect(reads()).toBe(0)
  })

  it('le dit quand le serveur ne répond pas', async () => {
    mockServer(null)
    await show()
    expect(await screen.findByText('Tes amis ne répondent pas')).toBeTruthy()
  })

  it('annonce une invitation une fois ; relit toutes les 10 s ici, 30 s ailleurs, jamais en partie', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mockServer({ friends: [friend('Lou', { room, invited: true })], requests: [] })
    await show('/reglages')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    const before = reads()
    await act(() => vi.advanceTimersByTimeAsync(20_000))
    expect(reads()).toBe(before)
    await act(() => vi.advanceTimersByTimeAsync(11_000))
    expect(reads()).toBe(before + 1)
    expect(toast).toHaveBeenCalledTimes(1)
  })

  it('l’invitation s’efface quand la partie commence : elle couvrait « Quitter » au téléphone', async () => {
    mockServer({ friends: [friend('Lou', { room, invited: true })], requests: [] })
    await show('/salon/ZZZZZZ')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    expect(toast.dismiss).not.toHaveBeenCalled()
    act(() => game.setGameState({ stage: 'game' } as Parameters<typeof game.setGameState>[0]))
    expect(toast.dismiss).toHaveBeenCalledWith('invite-ABCDEF')
  })

  it('annoncée sur la page d’invitation, elle s’efface en entrant au salon', async () => {
    mockServer({ friends: [friend('Lou', { room, invited: true })], requests: [] })
    await show('/rejoindre/ABCDEF')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    toast.dismiss.mockClear()
    act(() => go('/salon/ABCDEF'))
    expect(toast.dismiss).toHaveBeenCalledWith('invite-ABCDEF')
  })

  it('en partie, ne lit rien', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mockServer({ friends: [], requests: [] })
    await show('/salon/ABCDEF')
    act(() => game.setGameState({ stage: 'game' } as Parameters<typeof game.setGameState>[0]))
    const before = reads()
    await act(() => vi.advanceTimersByTimeAsync(61_000))
    expect(reads()).toBe(before)
  })
})
