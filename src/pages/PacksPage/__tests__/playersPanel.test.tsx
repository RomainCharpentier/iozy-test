/**
 * Joueurs (admin) : la liste des comptes, renommer, choisir le rôle, supprimer après
 * confirmation ; ni son propre rôle ni son propre compte. Serveur simulé (fetch).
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

import PlayersPanel from '@/pages/PacksPage/PlayersPanel'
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
  const lea = await screen.findByTestId('player-Léa')
  const admin = screen.getByTestId('player-admin')
  expect(admin.textContent).toMatch(/Admin/)
  // L'admin d'office : ni son rôle ni son compte ne se retirent d'ici
  await waitFor(() =>
    expect(
      within(admin)
        .getByRole('button', { name: /Supprimer le compte/ })
        .hasAttribute('disabled')
    ).toBe(true)
  )
  expect(
    within(admin).getByRole('combobox', { name: 'Rôle de admin' }).hasAttribute('disabled')
  ).toBe(true)

  fireEvent.click(within(lea).getByRole('button', { name: 'Renommer Léa' }))
  fireEvent.change(within(lea).getByLabelText('Nouveau pseudo'), { target: { value: 'Léa B' } })
  await act(async () => {
    fireEvent.click(within(lea).getByRole('button', { name: 'Enregistrer' }))
  })
  const renamed = await screen.findByTestId('player-Léa B')

  await act(async () => {
    fireEvent.change(within(renamed).getByRole('combobox', { name: 'Rôle de Léa B' }), {
      target: { value: 'editeur' },
    })
  })
  await waitFor(() =>
    expect(
      within(screen.getByTestId('player-Léa B')).getByText('Éditeur', { selector: 'span' })
    ).toBeTruthy()
  )
  const patch = fetchMock.mock.calls.find(
    ([, init]) => init?.method === 'PATCH' && String(init.body).includes('role')
  )!
  expect(JSON.parse(String(patch[1]?.body))).toEqual({ role: 'editeur' })

  fireEvent.click(
    within(screen.getByTestId('player-Léa B')).getByRole('button', { name: /Supprimer le compte/ })
  )
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
  })
  await waitFor(() => expect(screen.queryByTestId('player-Léa B')).toBeNull())
  expect(
    fetchMock.mock.calls.some(
      ([url, init]) => String(url).endsWith('/l1') && init?.method === 'DELETE'
    )
  ).toBe(true)
})
