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

it('« Rejouer » : le premier extrait repart avec tous ses essais', () => {
  const { result } = renderHook(() =>
    useSpeedRound({ roomCode: 'ABCDEF', enabled: true, questionIndex: 0 })
  )
  act(() =>
    handlers['game:guess-state']({
      questionIndex: 0,
      main: { attemptsLeft: 2, found: true, points: 90 },
      fields: {},
    })
  )
  expect(result.current.mainTarget.found).toBe(true)
  act(() => handlers['game:start']({}))
  expect(result.current.mainTarget.found).toBe(false)
  expect(result.current.mainTarget.attemptsLeft).toBe(3)
})

it('rechargé pendant la révélation : les points de la manche reviennent', () => {
  const { result } = renderHook(() =>
    useSpeedRound({ roomCode: 'ABCDEF', enabled: true, questionIndex: 1 })
  )
  act(() =>
    handlers['room:state']({
      game: { questionIndex: 1, roundPoints: { me: 95 }, foundAt: { me: 1900 } },
    })
  )
  expect(result.current.roundPoints?.points).toEqual({ me: 95 })
  expect(result.current.roundPoints?.foundAt).toEqual({ me: 1900 })
})

it('essai perdu dans une coupure : au retour, on peut rejouer et il ne passe pas pour envoyé', () => {
  const { result } = renderHook(() =>
    useSpeedRound({ roomCode: 'ABCDEF', enabled: true, questionIndex: 0 })
  )
  act(() => void result.current.submitGuess('Naruto'))
  expect(result.current.pending.main).toBe(true)
  act(() =>
    handlers['game:guess-state']({
      questionIndex: 0,
      main: { attemptsLeft: 1, found: false },
      fields: {},
    })
  )
  expect(result.current.pending.main).toBeFalsy()
  expect(result.current.lastSent()).toBeUndefined()
})
