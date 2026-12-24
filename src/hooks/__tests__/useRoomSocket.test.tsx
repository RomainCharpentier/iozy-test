/**
 * Jonction de l'invité (P1-6) : un seul `room:join` part, même quand l'effet tourne deux
 * fois avant la connexion (StrictMode), et un refus de session qui suit une jonction
 * réussie n'est pas montré au joueur.
 */
import { StrictMode } from 'react'
import { vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'

const { fakeSocket, listeners } = vi.hoisted(() => {
  const listeners: Record<string, ((payload?: unknown) => void)[]> = {}
  const fakeSocket = {
    connected: false,
    emit: vi.fn(),
    on: (event: string, cb: (payload?: unknown) => void) => {
      ;(listeners[event] ??= []).push(cb)
    },
    once: (event: string, cb: (payload?: unknown) => void) => {
      ;(listeners[event] ??= []).push(cb)
    },
    off: (event: string, cb: (payload?: unknown) => void) => {
      listeners[event] = (listeners[event] ?? []).filter((l) => l !== cb)
    },
  }
  return { fakeSocket, listeners }
})

vi.mock('@/utils/socket', () => ({
  connectSocket: () => fakeSocket,
  getSocket: () => fakeSocket,
  setCurrentRoom: vi.fn(),
  clearCurrentRoom: vi.fn(),
}))

import { useRoomSocketCreate, useRoomSocketJoin } from '@/hooks/useRoomSocket'
import { getPlayerId } from '@/utils/playerId'

const fire = (event: string, payload?: unknown) =>
  [...(listeners[event] ?? [])].forEach((cb) => cb(payload))

function Lobby({ onError }: { onError: (code: string, message: string) => void }) {
  useRoomSocketJoin({
    roomCode: 'ABC123',
    playerName: 'Léa',
    enabled: true,
    onJoined: vi.fn(),
    onError,
  })
  return null
}

beforeEach(() => {
  fakeSocket.connected = false
  fakeSocket.emit.mockClear()
  Object.keys(listeners).forEach((k) => delete listeners[k])
})

describe('useRoomSocketJoin', () => {
  it('un seul room:join quand l’effet tourne deux fois avant la connexion', () => {
    render(
      <StrictMode>
        <Lobby onError={vi.fn()} />
      </StrictMode>
    )
    expect(fakeSocket.emit).not.toHaveBeenCalledWith('room:join', expect.anything())
    act(() => {
      fakeSocket.connected = true
      fire('connect')
    })
    const joins = fakeSocket.emit.mock.calls.filter(([event]) => event === 'room:join')
    expect(joins).toHaveLength(1)
  })

  it('ignore un INVALID_SESSION qui suit une jonction réussie, pas les autres erreurs', () => {
    fakeSocket.connected = true
    const onError = vi.fn()
    render(<Lobby onError={onError} />)
    act(() => {
      fire('room:joined', { room: { players: [] }, sessionToken: 't' })
      fire('error', { code: 'INVALID_SESSION', message: 'Session invalide pour ce joueur' })
    })
    expect(onError).not.toHaveBeenCalled()
    act(() => fire('error', { code: 'ROOM_NOT_FOUND', message: 'Salon introuvable' }))
    expect(onError).toHaveBeenCalledWith('ROOM_NOT_FOUND', 'Salon introuvable')
  })
})

describe('revenir au salon après une longue absence', () => {
  const joins = () => fakeSocket.emit.mock.calls.filter(([event]) => event === 'room:join')

  it('invité retiré pendant son absence : il rentre tout seul, sans erreur', () => {
    fakeSocket.connected = true
    const onError = vi.fn()
    render(<Lobby onError={onError} />)
    act(() => fire('room:joined', { room: { players: [] }, sessionToken: 't' }))
    act(() => fire('error', { code: 'PLAYER_NOT_FOUND', message: 'Joueur introuvable' }))
    expect(joins()).toHaveLength(2)
    expect(onError).not.toHaveBeenCalled()
  })

  it('hôte retiré pendant son absence : il rentre, et apprend qu’il n’est plus hôte', () => {
    fakeSocket.connected = true
    const onHostLost = vi.fn()
    const categories = ['pop']
    function HostLobby() {
      useRoomSocketCreate({
        categories,
        playerName: 'Léa',
        timeLimit: 20,
        enabled: true,
        onHostLost,
      })
      return null
    }
    render(<HostLobby />)
    const me = getPlayerId()
    act(() =>
      fire('room:created', { roomCode: 'ABC123', room: { players: [{ id: me, isHost: true }] } })
    )
    act(() => fire('error', { code: 'PLAYER_NOT_FOUND', message: 'Joueur introuvable' }))
    expect(joins()).toHaveLength(1)
    expect(onHostLost).not.toHaveBeenCalled()
    act(() => fire('room:joined', { room: { players: [{ id: me, isHost: false }] } }))
    expect(onHostLost).toHaveBeenCalled()
  })
})
