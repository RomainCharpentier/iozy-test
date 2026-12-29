/**
 * Joueurs (admin) : la liste des comptes, filtrée et cherchée ; dans la fiche, renommer, choisir
 * le rôle, bannir et supprimer après confirmation ; ni son propre rôle ni son propre compte. Serveur simulé (fetch).
 */
import { vi, afterEach } from 'vitest'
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

import PlayersPanel from '@/pages/UsersPage/PlayersPanel'
import { AccountProvider } from '@/lib/account/GameAccount'

function reply(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    headers: new Headers(),
    json: async () => body,
  } as unknown as Response
}

const account = (id: string, pseudo: string, admin = false, extra: object = {}) => ({
  id,
  pseudo,
  createdAt: '2026-12-01T20:00:00Z',
  level: 3,
  games: 4,
  wins: 1,
  role: admin ? 'admin' : 'joueur',
  admin,
  adminByEnv: false,
  sessions: 1,
  packs: 0,
  lastLoginAt: null,
  look: { bg: 'rose', frame: 'aucun', title: null, chibi: null },
  ban: null,
  chat: true,
  ...extra,
})

afterEach(() => vi.restoreAllMocks())

it('liste, renomme, nomme éditeur et supprime ; pas soi-même', async () => {
  let list = [account('a1', 'admin', true, { adminByEnv: true }), account('l1', 'Léa')]
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    if (url.endsWith('/api/account/me'))
      return reply(200, { account: { pseudo: 'admin', avatar: '🎮', createdAt: 'x', admin: true } })
    if (url.endsWith('/api/admin/accounts')) return reply(200, { accounts: list })
    if (url.endsWith('/api/admin/accounts/l1') && method === 'PATCH') {
      const body = JSON.parse(String(init?.body))
      list = list.map((a) =>
        a.id === 'l1'
          ? {
              ...a,
              ...(body.pseudo ? { pseudo: body.pseudo } : {}),
              ...(body.role ? { role: body.role, admin: body.role === 'admin' } : {}),
            }
          : a
      )
      return reply(200, { account: list.find((a) => a.id === 'l1') })
    }
    if (url.endsWith('/api/admin/accounts/l1/ban')) {
      list = list.map((a) => (a.id === 'l1' ? { ...a, ban: { until: null } } : a))
      return reply(200, { account: list.find((a) => a.id === 'l1') })
    }
    if (url.endsWith('/api/admin/accounts/l1') && method === 'DELETE')
      return { ok: true, status: 204, headers: new Headers() } as unknown as Response
    return reply(404, { error: 'inconnu' })
  })

  render(
    <MemoryRouter>
      <AccountProvider>
        <PlayersPanel />
      </AccountProvider>
    </MemoryRouter>
  )
  await screen.findByTestId('player-Léa')
  expect(screen.getByTestId('player-admin').textContent).toMatch(/Admin/)
  const disabled = (role: string, name: string | RegExp) =>
    within(screen.getByTestId('account-sheet')).getByRole(role, { name }).hasAttribute('disabled')
  // L'admin d'office, ouvert d'abord : ni son rôle ni son compte ne se retirent d'ici
  await waitFor(() => expect(disabled('button', 'Supprimer')).toBe(true))
  expect(disabled('button', /^Bannir/)).toBe(true)
  expect(disabled('radio', 'Joueur')).toBe(true)

  // Chercher et filtrer
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lea' } })
  expect(screen.queryByTestId('player-admin')).toBeNull()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: /^Admins/ }))
  expect(screen.queryByTestId('player-Léa')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /^Tous/ }))

  fireEvent.click(screen.getByTestId('player-Léa'))
  const open = () => within(screen.getByTestId('account-sheet'))
  fireEvent.click(open().getByRole('button', { name: 'Pseudo' }))
  fireEvent.change(open().getByLabelText('Nouveau pseudo'), { target: { value: 'Léa B' } })
  await act(async () => {
    fireEvent.click(open().getByRole('button', { name: 'Enregistrer' }))
  })
  await screen.findByTestId('player-Léa B')

  await act(async () => {
    fireEvent.click(open().getByRole('radio', { name: 'Éditeur' }))
  })
  await waitFor(() =>
    expect(within(screen.getByTestId('player-Léa B')).getByText('Éditeur')).toBeTruthy()
  )
  const patch = fetchMock.mock.calls.find(
    ([, init]) => init?.method === 'PATCH' && String(init.body).includes('role')
  )!
  expect(JSON.parse(String(patch[1]?.body))).toEqual({ role: 'editeur' })

  // Bannir : une durée, puis une confirmation ; rien ne part avant
  const sent = (route: string) =>
    fetchMock.mock.calls.filter(([url]) => String(url).endsWith(`/l1${route}`))
  fireEvent.click(open().getByRole('button', { name: /^Bannir/ }))
  fireEvent.click(open().getByRole('button', { name: '7 jours' }))
  expect(sent('/ban')).toHaveLength(0)
  await act(async () => {
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Bannir' }))
  })
  expect(JSON.parse(String(sent('/ban')[0][1]?.body))).toEqual({ days: 7 })
  await screen.findByRole('button', { name: /Lever le bannissement/ })
  expect(screen.getByTestId('player-Léa B').textContent).toMatch(/Banni/)

  fireEvent.click(open().getByRole('button', { name: 'Supprimer' }))
  await act(async () => {
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }))
  })
  await waitFor(() => expect(screen.queryByTestId('player-Léa B')).toBeNull())
  expect(sent('').some(([, init]) => init?.method === 'DELETE')).toBe(true)
})
