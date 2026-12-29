import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const { handlers, socket, game } = vi.hoisted(() => {
  const handlers: Record<string, (payload: unknown) => void> = {}
  return {
    handlers,
    socket: {
      emit: vi.fn(),
      on: (event: string, cb: (payload: unknown) => void) => {
        handlers[event] = cb
      },
      off: (event: string) => {
        delete handlers[event]
      },
    },
    game: { current: null as { roomCode: string; role: string } | null },
  }
})
vi.mock('@/utils/socket', () => ({ getSocket: () => socket }))
vi.mock('@/utils/playerId', () => ({ getPlayerId: () => 'me' }))
vi.mock('@/lib/game/GameContext', () => ({ useGameState: () => ({ gameState: game.current }) }))

import CastButton from '@/components/layout/CastButton'

const mount = () =>
  render(
    <MemoryRouter>
      <CastButton />
    </MemoryRouter>
  )
const button = () => screen.queryByTestId('cast-button')

beforeEach(() => {
  socket.emit.mockClear()
  game.current = { roomCode: 'ABC123', role: 'host' }
})
afterEach(() => vi.restoreAllMocks())

it('l’hôte seulement ; un invité promu hôte le reçoit', () => {
  game.current = { roomCode: 'ABC123', role: 'guest' }
  mount()
  expect(button()).toBeNull()
  act(() => handlers['room:state']({ players: [{ id: 'me', isHost: true }] }))
  expect(button()).toBeTruthy()
})

it('« Autre télé » : le quatrième chiffre relie, un code faux se dit', () => {
  mount()
  fireEvent.click(button()!)
  expect(screen.getByTestId('screen-url').textContent).toBe('localhost:3000/ecran')
  fireEvent.change(screen.getByLabelText('Code affiché sur la télé'), {
    target: { value: '12a34' },
  })
  expect(socket.emit).toHaveBeenCalledWith('screen:pair', { roomCode: 'ABC123', code: '1234' })
  act(() => handlers.error({ code: 'SCREEN_CODE_INVALID' }))
  expect(screen.getByRole('alert').textContent).toBe('Ce code ne marche pas.')
})

it('« Cet écran » : seule la fenêtre ouverte relie, et une seule fois', () => {
  const opened = document.createElement('iframe')
  document.body.append(opened)
  const win = opened.contentWindow!
  vi.spyOn(window, 'open').mockReturnValue(win)
  mount()
  fireEvent.click(button()!)
  fireEvent.click(screen.getByRole('button', { name: 'Cet écran' }))
  const receive = (data: unknown, source: Window, origin = window.location.origin) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data, source, origin }))
    })
  receive('1111', window)
  receive('2222', win, 'https://ailleurs.test')
  receive('abcd', win)
  expect(socket.emit).not.toHaveBeenCalled()
  receive('3333', win)
  receive('4444', win)
  expect(socket.emit.mock.calls).toEqual([['screen:pair', { roomCode: 'ABC123', code: '3333' }]])
  opened.remove()
})
