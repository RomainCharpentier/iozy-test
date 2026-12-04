import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react'
import type { Category, Question } from '@/types'
import type { GameMode, Player } from '@/lib/game/types'

interface GameState {
  categories: Category[]
  questions: Question[]
  gameMode: GameMode
  players: Player[]
  playerName: string
  roomCode?: string | null
  /** Nombre d'extraits proposé par défaut dans le salon (le format choisi sur l'accueil). */
  questionCount?: number
  /** Chrono proposé par défaut dans le salon (le format choisi), en secondes */
  timeLimit?: number
  /** D'où vient la partie : « Retour » du salon y ramène (partie rapide : accueil). */
  origin?: 'quick' | 'themes'
  /** Hôte (il a créé le salon) ou invité : `/salon/:code` choisit l'écran du salon */
  role?: 'host' | 'guest'
  /** Au salon ou en partie, sous la même adresse `/salon/:code` (la coquille s'efface en partie) */
  stage?: 'lobby' | 'game'
  /** Packs joués (N-01) : quand il y en a, le serveur tire dans les packs, pas par thèmes */
  packs?: { id: string; name: string }[]
}

interface GameContextType {
  gameState: GameState | null
  setGameState: (state: GameState) => void
  updateGameState: (updates: Partial<GameState>) => void
  setRoomCode: (code: string) => void
  startGame: () => void
  clearGameState: () => void
}

const GameContext = createContext<GameContextType | undefined>(undefined)

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, setGameState] = useState<GameState | null>(null)

  const updateGameState = useCallback((updates: Partial<GameState>) => {
    setGameState((prev) => (prev ? { ...prev, ...updates } : prev))
  }, [])

  const setRoomCode = useCallback((code: string) => {
    setGameState((prev) =>
      prev
        ? { ...prev, roomCode: code }
        : {
            categories: [],
            questions: [],
            gameMode: 'online',
            players: [],
            playerName: '',
            roomCode: code,
          }
    )
  }, [])

  const startGame = useCallback(() => {
    // Cette fonction peut être utilisée pour marquer le début du jeu
  }, [])

  const clearGameState = useCallback(() => {
    setGameState(null)
  }, [])

  const value = useMemo(
    () => ({
      gameState,
      setGameState,
      updateGameState,
      setRoomCode,
      startGame,
      clearGameState,
    }),
    [gameState, updateGameState, setRoomCode, startGame, clearGameState]
  )

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGameState() {
  const context = useContext(GameContext)
  if (context === undefined) {
    throw new Error('useGameState must be used within a GameProvider')
  }
  return context
}
