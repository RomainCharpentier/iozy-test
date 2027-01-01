/**
 * Lobby invité : un invité devenu hôte (l'hôte a quitté le salon) peut lancer la partie
 * avec les réglages du salon ; les autres invités attendent toujours.
 */
import { vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import type { RoomSettings } from '@/hooks/useRoomSocket'

const { toastError, fakeSocket, hookState, getQuestionsForCategories } = vi.hoisted(() => ({
  toastError: vi.fn(),
  getQuestionsForCategories: vi.fn(),
  fakeSocket: { connected: true, emit: vi.fn(), on: vi.fn(), off: vi.fn() },
  hookState: {
    isHost: true,
    settings: null as RoomSettings | null,
    onError: null as null | ((code: string, message: string) => void),
  },
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: toastError }),
}))

vi.mock('@/utils/sounds', () => ({
  soundManager: {
    play: vi.fn(),
    playIfQuiet: vi.fn(),
    setEnabled: vi.fn(),
    setVolume: vi.fn(),
  },
}))

vi.mock('@/utils/socket', () => ({
  getSocket: () => fakeSocket,
}))
vi.mock('@/components/common/useLobbyChat', () => ({ useLobbyChat: () => ({}) }))

// Le compte vient du résumé public de la banque (F-02)
vi.mock('@/services/bankService', () => ({
  loadBankSummary: async () => null,
  countAvailable: async (cats: string[]) => (await getQuestionsForCategories(cats))?.length ?? null,
}))

vi.mock('@/hooks/useRoomSocket', () => ({
  useRoomSocketJoin: (params: { onError: (code: string, message: string) => void }) => {
    hookState.onError = params.onError
    return {
      players: [{ id: 'me', name: 'Invité', score: 0, isHost: hookState.isHost, connected: true }],
      isHost: hookState.isHost,
      settings: hookState.settings,
      gameStarted: false,
      leaveRoom: vi.fn(),
    }
  },
}))

import RoomJoiner from '@/pages/RoomJoinerPage/RoomJoiner'

function renderJoiner() {
  return render(
    <RoomJoiner roomCode="ABC123" playerName="Invité" onJoined={vi.fn()} onBack={vi.fn()} />
  )
}

beforeEach(() => {
  toastError.mockClear()
  fakeSocket.emit.mockClear()
  hookState.isHost = true
  hookState.settings = { categories: ['anime'], defaultTimeLimit: 15 }
  getQuestionsForCategories.mockResolvedValue([{ id: 'q1', answer: 'A' }])
})

describe('RoomJoiner', () => {
  it('salon disparu (serveur redémarré) : retour à l’accueil, pas une attente sans fin', () => {
    const onBack = vi.fn()
    render(<RoomJoiner roomCode="ABC123" playerName="Invité" onJoined={vi.fn()} onBack={onBack} />)
    act(() => hookState.onError?.('ROOM_NOT_FOUND', 'Salon introuvable'))
    expect(toastError).toHaveBeenCalledWith('Ce salon n’existe plus.')
    expect(onBack).toHaveBeenCalled()
  })

  it('un invité devenu hôte lance la partie avec les réglages du salon', async () => {
    renderJoiner()
    expect(screen.getByText('Tu es maintenant l’hôte.')).toBeTruthy()
    expect(screen.queryByText('L’hôte prépare la partie')).toBeNull()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Démarrer la partie/ }))
    })

    expect(getQuestionsForCategories).toHaveBeenCalledWith(['anime'])
    // Le serveur tire les extraits avec les thèmes du salon : aucune question ne part du client
    expect(fakeSocket.emit).toHaveBeenCalledWith('game:start', {
      roomCode: 'ABC123',
      categories: ['anime'],
      defaultTimeLimit: 15,
      questionCount: 20,
    })
    expect((screen.getByRole('button', { name: /Démarrage…/ }) as HTMLButtonElement).disabled).toBe(
      true
    )
  })

  it('nombre d’extraits illisible : le serveur décide, on lance quand même', async () => {
    getQuestionsForCategories.mockResolvedValue(null)
    renderJoiner()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Démarrer la partie/ }))
    })
    expect(fakeSocket.emit).toHaveBeenCalledWith('game:start', expect.anything())
  })

  it('rend le bouton après une erreur du serveur', async () => {
    renderJoiner()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Démarrer la partie/ }))
    })

    act(() => {
      hookState.onError?.('NO_QUESTIONS', 'Aucune question disponible')
    })

    expect(toastError).toHaveBeenCalledWith('Aucune question disponible')
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: /Démarrer la partie/ }) as HTMLButtonElement).disabled
      ).toBe(false)
    )
  })

  it('rend le bouton quand le serveur ne répond pas', async () => {
    vi.useFakeTimers()
    try {
      renderJoiner()
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Démarrer la partie/ }))
      })
      expect(screen.getByRole('button', { name: /Démarrage…/ })).toBeTruthy()

      act(() => {
        vi.advanceTimersByTime(5000)
      })

      expect(toastError).toHaveBeenCalledWith('Le jeu ne répond pas. Réessaie.')
      expect(
        (screen.getByRole('button', { name: /Démarrer la partie/ }) as HTMLButtonElement).disabled
      ).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it("un invité qui n'est pas hôte attend, sans bouton de lancement", () => {
    hookState.isHost = false
    renderJoiner()
    expect(screen.getByText('L’hôte prépare la partie')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Démarrer la partie/ })).toBeNull()
  })

  it('un code d’erreur technique ne s’affiche pas tel quel', () => {
    renderJoiner()
    act(() => hookState.onError?.('INVALID_PAYLOAD', 'Payload invalide'))
    expect(toastError).toHaveBeenCalledWith('Impossible de joindre le salon. Réessaie.')
  })
})
