/**
 * Rapidité : l'échéance de la devinette suit l'heure du serveur, pas le chrono affiché.
 */
import { act, renderHook } from '@testing-library/react'
import { vi } from 'vitest'
import { useSpeedRound } from '@/pages/GamePage/useSpeedRound'

const handlers: Record<string, (data?: unknown) => void> = {}
const socket = {
  on: (ev: string, fn: (data?: unknown) => void) => {
    handlers[ev] = fn
  },
  off: vi.fn(),
  emit: vi.fn(),
}
vi.mock('@/utils/socket', () => ({ getSocket: () => socket }))

it('« go », pause, synchro, validation', () => {
  vi.useFakeTimers({ now: 10_000 })
  const { result } = renderHook(() =>
    useSpeedRound({ roomCode: 'ABCDEF', enabled: true, questionIndex: 2 })
  )
  // Horloge du serveur en avance de 500 ms ; départ dans 1 s, 15 s de chrono
  act(() => handlers['game:go']({ startedAt: 11_500, durationMs: 15_000, serverTime: 10_500 }))
  expect(result.current.deadline).toBe(26_000)
  act(() => handlers['game:paused']())
  expect(result.current.deadline).toBeNull()
  act(() => handlers['game:sync']({ timeRemainingMs: 4_000, questionIndex: 2 }))
  expect(result.current.deadline).toBe(14_000)
  act(() => handlers['game:sync']({ timeRemainingMs: 6_000, phase: 'reveal', questionIndex: 2 }))
  expect(result.current.deadline).toBe(14_000)
  act(() => handlers['game:answers-validated']({ questionIndex: 2 }))
  expect(result.current.deadline).toBeNull()
  vi.useRealTimers()
})
