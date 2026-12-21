import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from 'react'
import type { Category, Question } from '@/types'
import type { GameRules } from '@/lib/game/rules'
import type { GameDifficulty } from '@/services/eveningService'
import type { GameMode, Player } from '@/lib/game/types'
import { leaveRoom } from '@/lib/game/roomActions'
import { forgetRoomChat } from '@/lib/game/chatLog'

/** Un salon préréglé depuis l'accueil (« Façons de jouer ») */
export interface RoomPreset {
  /** Nombre d'équipes (0 = chacun pour soi) */
  teams?: number
  /** L'hôte joue (vrai) ou anime (faux) */
  hostPlays?: boolean
  /** « Relier une télé » déjà ouvert */
  screen?: boolean
  /** Seul : le salon lance la partie tout de suite, sans s'afficher */
  solo?: boolean
  /** Salon public, listé sur l'accueil */
  isPublic?: boolean
  /** Le reste d'un type de partie enregistré (thèmes, nombre et chrono passent à côté) */
  rules?: GameRules
  difficulty?: GameDifficulty
  maxPlayers?: number | null
  lateJoin?: boolean
}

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
  /** Réglages de départ du salon choisis sur l'accueil */
  preset?: RoomPreset
}

interface GameContextType {
  gameState: GameState | null
  setGameState: (state: GameState | null) => void
  updateGameState: (updates: Partial<GameState>) => void
  setRoomCode: (code: string) => void
  startGame: () => void
  clearGameState: () => void
}

const GameContext = createContext<GameContextType | undefined>(undefined)

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, setRawGameState] = useState<GameState | null>(null)

  // Un nouveau salon (partie rapide, invitation) remplace l'ancien : on quitte celui-ci,
  // puisque changer de page ne le quitte plus
  const roomRef = useRef<string | null>(null)
  roomRef.current = gameState?.roomCode ?? null
  const setGameState = useCallback((next: GameState | null) => {
    const previous = roomRef.current
    if (previous && previous !== next?.roomCode) {
      leaveRoom(previous)
      forgetRoomChat()
    }
    roomRef.current = next?.roomCode ?? null
    setRawGameState(next)
  }, [])

  const updateGameState = useCallback((updates: Partial<GameState>) => {
    setRawGameState((prev) => (prev ? { ...prev, ...updates } : prev))
  }, [])

  const setRoomCode = useCallback((code: string) => {
    setRawGameState((prev) =>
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

  /** Oublie le salon et le quitte côté serveur */
  const clearGameState = useCallback(() => {
    setGameState(null)
  }, [setGameState])

  const value = useMemo(
    () => ({
      gameState,
      setGameState,
      updateGameState,
      setRoomCode,
      startGame,
      clearGameState,
    }),
    [gameState, setGameState, updateGameState, setRoomCode, startGame, clearGameState]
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
