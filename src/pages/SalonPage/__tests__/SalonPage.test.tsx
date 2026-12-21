/**
 * Quitter une partie ramène à l'accueil, jamais à l'invitation du salon qu'on vient de fermer.
 */
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import type { ReactNode } from 'react'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import { saveResume } from '@/lib/game/resume'
import SalonPage from '@/pages/SalonPage/SalonPage'

vi.mock('@/utils/socket', () => ({
  connectSocket: () => ({ on: vi.fn(), off: vi.fn() }),
  clearCurrentRoom: vi.fn(),
  getSocket: () => null,
}))

vi.mock('@/pages/RoomCreatorPage/RoomCreator', () => ({ default: () => null }))
vi.mock('@/pages/RoomJoinerPage/RoomJoiner', () => ({ default: () => null }))
vi.mock('@/pages/GamePage/Game', () => ({
  default: ({ onEndGame }: { onEndGame: () => void }) => (
    <button type="button" onClick={onEndGame}>
      Quitter
    </button>
  ),
}))

/** Comme AppShell : la partie vit hors de la coquille, donc la page est recréée en sortant */
function Shell({ children }: { children: ReactNode }) {
  const { gameState } = useGameState()
  return gameState?.stage === 'game' ? <div>{children}</div> : <main>{children}</main>
}

it('« Quitter » en partie mène à l’accueil', async () => {
  saveResume('ABCDEF', 'Léa', { role: 'guest', stage: 'game' })
  render(
    <GameProvider>
      <MemoryRouter initialEntries={['/salon/ABCDEF']}>
        <Shell>
          <Routes>
            <Route path="/" element={<p>Accueil</p>} />
            <Route path="/rejoindre/:code" element={<p>Invitation</p>} />
            <Route path="/salon/:code" element={<SalonPage />} />
          </Routes>
        </Shell>
      </MemoryRouter>
    </GameProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Quitter' }))
  expect(await screen.findByText('Accueil')).toBeTruthy()
  expect(screen.queryByText('Invitation')).toBeNull()
})
