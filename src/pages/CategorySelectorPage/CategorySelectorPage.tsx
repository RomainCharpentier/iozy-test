import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/CategorySelectorPage/CategorySelectorPage.module.scss'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useGameState } from '@/lib/game/GameContext'
import CategorySelector from '@/pages/CategorySelectorPage/CategorySelector'
import BackLink from '@/components/common/BackLink'
import type { Category } from '@/types'
import type { GameMode, Player } from '@/lib/game/types'
import { QuestionService } from '@/services/questionService'
import { countAvailable } from '@/services/bankService'
import { isSolo } from '@/lib/game/gameMode'

export default function CategorySelectorPage() {
  const navigate = useNavigate()
  const { setGameState } = useGameState()
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false)

  const handleStartGame = async (
    categories: Category[],
    mode: GameMode,
    configuredPlayers: Player[],
    name: string
  ) => {
    if (categories.length === 0) {
      toast.error('Veuillez sélectionner au moins une catégorie !', {
        icon: '📂',
      })
      return
    }

    setIsLoadingQuestions(true)
    try {
      // En ligne, le serveur tire les extraits (F-02) : seul le solo a besoin des
      // questions elles-mêmes.
      const isSoloGame = isSolo(mode)
      const available = await countAvailable(categories)
      const questions = isSoloGame
        ? QuestionService.shuffleQuestions(
            await QuestionService.getQuestionsForCategories(categories)
          )
        : []

      if (available === 0 || (isSoloGame && questions.length === 0)) {
        toast.error('Aucune question disponible pour les catégories sélectionnées !', {
          icon: '❌',
        })
        return
      }

      setGameState({
        categories,
        questions,
        gameMode: mode,
        players: configuredPlayers.map((p) => ({ ...p, score: 0 })),
        playerName: name,
      })

      // Utiliser la même interface pour solo et multijoueur
      navigate('/room/create')
    } catch (error) {
      console.error('Erreur lors du chargement des questions:', error)
      toast.error('Erreur lors du chargement des questions', {
        icon: '⚠️',
      })
    } finally {
      setIsLoadingQuestions(false)
    }
  }

  return (
    <div className={styles.page}>
      <BackLink to="/" label="Jouer" />
      {isLoadingQuestions ? (
        <div className={styles.loadingState} role="status">
          <div className={styles.spinner} aria-hidden="true"></div>
          <p className={ds.textSecondary}>Chargement des questions…</p>
        </div>
      ) : (
        <CategorySelector onStartGame={handleStartGame} />
      )}
    </div>
  )
}
