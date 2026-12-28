import { act, render, screen } from '@testing-library/react'
import { vi } from 'vitest'

const socket = vi.hoisted(() => ({ connected: true, on: vi.fn(), off: vi.fn() }))
vi.mock('@/utils/socket', () => ({ connectSocket: () => socket }))

import ConnectionBanner from '@/components/common/ConnectionBanner'

afterEach(() => vi.useRealTimers())

it.each([
  [false, 1],
  [true, 0],
])('écran ouvert, connecté = %s : le bandeau dit vrai', (connected, shown) => {
  vi.useFakeTimers()
  socket.connected = connected
  render(<ConnectionBanner />)
  // Le temps d'une première connexion ne compte pas comme une coupure
  expect(screen.queryByTestId('connection-lost')).toBeNull()
  act(() => vi.advanceTimersByTime(2000))
  expect(screen.queryAllByTestId('connection-lost')).toHaveLength(shown)
})
