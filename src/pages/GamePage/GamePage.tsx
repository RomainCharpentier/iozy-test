import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGameState } from '@/lib/game/GameContext'
import { isOnline } from '@/lib/game/gameMode'
import { clearResume, loadResume } from '@/lib/game/resume'
import type { Category, Question } from '@/types'
import Game from '@/pages/GamePage/Game'

export default function GamePage() {
  const navigate = useNavigate()
  const { gameState, setGameState, updateGameState, clearGameState } = useGameState()
  const isMultiplayer = isOnline(gameState?.gameMode)

  useEffect(() => {
    if (!gameState) {
      // Rechargement en pleine partie (A-13) : l'onglet sait dans quel salon il jouait.
      // La partie s'y raccroche avec son jeton ; un salon disparu affiche l'écran d'erreur.
      const resume = loadResume()
      if (resume) {
        setGameState({
          categories: [],
          questions: [],
          gameMode: 'online',
          players: [],
          playerName: resume.playerName,
          roomCode: resume.roomCode,
        })
        return
      }
      navigate('/')
      return
    }

    if (!isMultiplayer && (!gameState.questions || gameState.questions.length === 0)) {
      navigate('/')
    }
  }, [gameState, isMultiplayer, navigate, setGameState])

  if (!gameState) {
    return null
  }

  if (!isMultiplayer && (!gameState.questions || gameState.questions.length === 0)) {
    return null
  }

  const handleEndGame = () => {
    clearResume()
    clearGameState()
    navigate('/')
  }

  const handleRestartWithNewCategories = (newCategories: Category[], newQuestions: Question[]) => {
    if (gameState) {
      updateGameState({
        categories: newCategories,
        questions: newQuestions,
        players: gameState.players.map((p) => ({ ...p, score: 0 })),
      })
    }
  }

  return (
    <Game
      questions={gameState.questions || []}
      categories={gameState.categories || []}
      gameMode={gameState.gameMode}
      players={gameState.players || []}
      roomCode={gameState.roomCode || null}
      playerName={gameState.playerName}
      onEndGame={handleEndGame}
      onRestartWithNewCategories={handleRestartWithNewCategories}
    />
  )
}
