/** Page rechargée hors du salon : la pastille y ramène encore, tant que le salon existe */
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { loadRoomPreview } = vi.hoisted(() => ({ loadRoomPreview: vi.fn() }))
vi.mock('@/services/roomService', () => ({ loadRoomPreview }))

/** Recharge la page : modules neufs, `sessionStorage` gardé */
async function reload() {
  vi.resetModules()
  const { GameProvider } = await import('@/lib/game/GameContext')
  const { default: RoomReturn } = await import('@/components/layout/RoomReturn')
  render(
    <MemoryRouter initialEntries={['/profil']}>
      <GameProvider>
        <RoomReturn />
      </GameProvider>
    </MemoryRouter>
  )
}

beforeEach(async () => {
  sessionStorage.clear()
  loadRoomPreview.mockReset()
  const { saveResume } = await import('@/lib/game/resume')
  saveResume('K7QF2M', 'Léa', { role: 'guest', stage: 'lobby' })
})

it('ramène au salon qui existe encore', async () => {
  loadRoomPreview.mockResolvedValue({ status: 'ok' })
  await reload()
  const link = await screen.findByRole('link', { name: /Revenir au salon/ })
  expect(link.getAttribute('href')).toBe('/salon/K7QF2M')
})

it('ne montre rien quand le salon a disparu', async () => {
  loadRoomPreview.mockResolvedValue({ status: 'not-found' })
  await reload()
  await waitFor(() => expect(loadRoomPreview).toHaveBeenCalledWith('K7QF2M'))
  expect(screen.queryByTestId('room-return')).toBeNull()
})
