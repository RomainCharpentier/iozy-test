/** « Effacer mon nom » : au bas de ses soirées, après confirmation ; la liste est relue. */
import { vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const service = vi.hoisted(() => ({ loadMyEvenings: vi.fn(), eraseMyName: vi.fn() }))
vi.mock('@/services/eveningService', async (original) => ({
  ...(await original<object>()),
  ...service,
}))
vi.mock('@/pages/ProfilePage/ui/MyCard', () => ({ default: () => null }))

import EveningsPage, { Evenings } from '@/pages/EveningsPage/EveningsPage'

const evening = {
  id: 'e1',
  title: 'Soirée du 14 décembre',
  startedAt: '2026-12-14T20:00:00.000Z',
  updatedAt: '2026-12-14T21:00:00.000Z',
  games: 2,
  players: 3,
  winner: null,
  faces: [],
  me: { key: 'k', name: 'Léa', rank: 1, won: true },
}

it('efface son nom après confirmation, puis relit la liste', async () => {
  service.loadMyEvenings.mockResolvedValueOnce([evening]).mockResolvedValueOnce([])
  service.eraseMyName.mockResolvedValue(1)
  render(<EveningsPage />, { wrapper: MemoryRouter })

  fireEvent.click(await screen.findByRole('button', { name: 'Effacer mon nom' }))
  expect(service.eraseMyName).not.toHaveBeenCalled()
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Effacer mon nom'))

  await waitFor(() => expect(screen.getByText('Pas encore de partie')).toBeTruthy())
  expect(service.eraseMyName).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('button', { name: 'Effacer mon nom' })).toBeNull()
})

it('la courte liste de la page Amis ne l’a pas', async () => {
  service.loadMyEvenings.mockResolvedValue([evening])
  render(<Evenings limit={3} />, { wrapper: MemoryRouter })
  await screen.findByText('Soirée du 14 décembre')
  expect(screen.queryByRole('button', { name: 'Effacer mon nom' })).toBeNull()
})
