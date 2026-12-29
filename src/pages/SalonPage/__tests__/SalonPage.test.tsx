/**
 * Quitter une partie ramène à l'accueil, jamais à l'invitation du salon qu'on vient de fermer.
 */
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import type { GameState } from '@/lib/game/types'
import { saveResume } from '@/lib/game/resume'
import SalonPage from '@/pages/SalonPage/SalonPage'

const { listeners, toastSpy } = vi.hoisted(() => ({
  toastSpy: vi.fn(),
  listeners: {} as Record<string, (payload: unknown) => void>,
}))
vi.mock('sonner', () => ({ toast: toastSpy }))
vi.mock('@/utils/socket', () => ({
  connectSocket: () => ({
    on: (event: string, cb: (payload: unknown) => void) => (listeners[event] = cb),
    off: vi.fn(),
  }),
  clearCurrentRoom: vi.fn(),
  getSocket: () => null,
}))

vi.mock('@/pages/RoomCreatorPage/RoomCreator', () => ({
  default: ({ preset, onHostLost }: { preset?: object; onHostLost: () => void }) => (
    <button type="button" onClick={onHostLost}>
      Hôte {preset ? 'avec préréglage' : 'sans préréglage'}
    </button>
  ),
}))
vi.mock('@/pages/RoomJoinerPage/RoomJoiner', () => ({ default: () => <p>Invité</p> }))
vi.mock('@/pages/GamePage/Game', () => ({
  default: ({ onEndGame, onBackToLobby }: { onEndGame: () => void; onBackToLobby: () => void }) => (
    <>
      <button type="button" onClick={onEndGame}>
        Quitter
      </button>
      <button type="button" onClick={onBackToLobby}>
        Retour au salon
      </button>
    </>
  ),
}))

it('« Quitter » en partie mène à l’accueil', async () => {
  saveResume('ABCDEF', 'Léa', { role: 'guest', stage: 'game' })
  render(
    <GameProvider>
      <MemoryRouter initialEntries={['/salon/ABCDEF']}>
        <Routes>
          <Route path="/" element={<p>Accueil</p>} />
          <Route path="/rejoindre/:code" element={<p>Invitation</p>} />
          <Route path="/salon/:code" element={<SalonPage />} />
        </Routes>
      </MemoryRouter>
    </GameProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Quitter' }))
  expect(await screen.findByText('Accueil')).toBeTruthy()
  expect(screen.queryByText('Invitation')).toBeNull()
})

/** Le contexte d'une partie déjà ouverte, préréglage compris */
function Seed({ state }: { state: Partial<GameState> }) {
  const { gameState, setGameState } = useGameState()
  return gameState ? null : (
    <button
      type="button"
      onClick={() =>
        setGameState({
          categories: ['pop'],
          questions: [],
          gameMode: 'online',
          players: [],
          roomCode: 'ABCDEF',
          ...state,
        })
      }
    >
      Ouvrir
    </button>
  )
}

function open(state: Partial<GameState>) {
  render(
    <GameProvider>
      <Seed state={state} />
      <MemoryRouter initialEntries={['/salon/ABCDEF']}>
        <Routes>
          <Route path="/rejoindre/:code" element={<Navigate to="/salon/ABCDEF" replace />} />
          <Route path="/salon/:code" element={<Opened />} />
        </Routes>
      </MemoryRouter>
    </GameProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }))
}
const Opened = () => (useGameState().gameState ? <SalonPage /> : null)

it('« Retour au salon » : le préréglage (solo, public…) ne s’applique plus', async () => {
  open({ role: 'host', stage: 'game', preset: { solo: true } })
  fireEvent.click(await screen.findByRole('button', { name: 'Retour au salon' }))
  expect(await screen.findByText('Hôte sans préréglage')).toBeTruthy()
})

it('invité devenu hôte en partie : « Retour au salon » ouvre le salon de l’hôte', async () => {
  open({ role: 'guest', stage: 'game' })
  fireEvent.click(await screen.findByRole('button', { name: 'Retour au salon' }))
  expect(await screen.findByText(/^Hôte/)).toBeTruthy()
})

it('l’hôte remplacé pendant son absence retrouve le salon côté invité', async () => {
  open({ role: 'host', stage: 'lobby' })
  fireEvent.click(await screen.findByText(/^Hôte/))
  expect(await screen.findByText('Invité')).toBeTruthy()
})

it('retiré par l’hôte pendant une coupure : il l’apprend en revenant', async () => {
  open({ role: 'guest', stage: 'game' })
  await screen.findByRole('button', { name: 'Quitter' })
  act(() => listeners.error({ code: 'KICKED', message: 'L’hôte t’a retiré de ce salon.' }))
  expect(screen.queryByRole('button', { name: 'Quitter' })).toBeNull()
})

it('compte banni : le message du serveur, à l’arrivée comme en cours de partie', async () => {
  open({ role: 'guest', stage: 'game' })
  await screen.findByRole('button', { name: 'Quitter' })
  act(() => listeners.error({ code: 'ACCOUNT_BANNED', message: 'Ce compte est banni.' }))
  expect(toastSpy).toHaveBeenLastCalledWith('Ce compte est banni.')
  expect(screen.queryByRole('button', { name: 'Quitter' })).toBeNull()
  act(() => listeners['room:kicked']({ roomCode: 'ABCDEF', message: 'Compte suspendu.' }))
  expect(toastSpy).toHaveBeenLastCalledWith('Compte suspendu.')
})
