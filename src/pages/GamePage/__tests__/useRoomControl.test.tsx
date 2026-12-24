/** Écran de fin en équipes : l'hôte qui règle déjà la partie suivante n'y change rien */
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const { listeners } = vi.hoisted(() => ({
  listeners: {} as Record<string, (payload: unknown) => void>,
}))
vi.mock('@/utils/socket', () => ({
  getSocket: () => ({
    on: (event: string, cb: (payload: unknown) => void) => (listeners[event] = cb),
    off: vi.fn(),
  }),
}))

import { useRoomControl } from '@/pages/GamePage/useRoomControl'

it('les scores des équipes restent ceux de la partie jusqu’à la suivante', () => {
  const { result } = renderHook(() => useRoomControl({ roomCode: 'ABCDEF', playerId: 'a' }))
  const state = (phase: string, teams: number, teamScores: object) =>
    act(() => listeners['room:state']({ phase, settings: { teams }, teamScores }))
  state('playing', 2, { rose: 3, violet: 1 })
  act(() =>
    listeners['game:end']({
      teams: [
        { id: 'rose', score: 4 },
        { id: 'violet', score: 1 },
      ],
    })
  )
  state('waiting', 3, { rose: 0, violet: 0, cyan: 0 })
  expect(result.current.teams).toBe(2)
  expect(result.current.teamScores).toEqual({ rose: 4, violet: 1 })
  state('playing', 3, { rose: 0, violet: 0, cyan: 0 })
  expect(result.current.teams).toBe(3)
  expect(result.current.teamScores).toEqual({ rose: 0, violet: 0, cyan: 0 })
})
