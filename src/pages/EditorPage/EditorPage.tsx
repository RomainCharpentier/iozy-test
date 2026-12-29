import styles from '@/pages/EditorPage/EditorPage.module.scss'
import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { QuestionService } from '@/services/questionService'
import { canEditBank } from '@/services/bankService'
import type { Question } from '@/types'
import QuestionEditor from '@/pages/EditorPage/QuestionEditor'
import CategoryManager from '@/pages/EditorPage/CategoryManager'
import BackLink from '@/components/common/BackLink'
import { Lock } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import ds from '@/styles/shared/DesignSystem.module.scss'

export default function EditorPage() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [isLoading, setIsLoading] = useState(true)
  // Si le chargement échoue, l'éditeur n'est pas affiché : aucune sauvegarde possible
  const [loadError, setLoadError] = useState<string | null>(null)
  // La banque est réservée à qui peut l'éditer (A-12) : les autres voient pourquoi
  const [isReserved, setIsReserved] = useState(false)
  const [showCategories, setShowCategories] = useState(false)

  useEffect(() => {
    document.title = 'Éditeur · IozyTest'
    loadQuestions()
  }, [])

  const loadQuestions = async () => {
    try {
      setIsLoading(true)
      // Sans droit d'édition, rien n'est demandé : la banque n'est pas pour cet appareil (A-12)
      if (!(await canEditBank())) {
        setIsReserved(true)
        setLoadError(null)
        return
      }
      const allQuestions = await QuestionService.getAllQuestions()
      setQuestions(allQuestions)
      setLoadError(null)
      setIsReserved(false)
    } catch (error) {
      if (QuestionService.isUnauthorized(error)) {
        setIsReserved(true)
        setLoadError(null)
        return
      }
      console.error('Erreur lors du chargement des questions:', error)
      const message = error instanceof Error ? error.message : 'Erreur inconnue'
      setLoadError(message)
      toast.error('Erreur lors du chargement des questions : édition désactivée', {
        description: message,
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (isReserved) {
    // Servie sous /test à côté d'IozyCore, la connexion se fait à la racine du site
    const canSignIn = import.meta.env.BASE_URL !== '/'
    return (
      <>
        <BackLink to="/" label="Jouer" />
        <EmptyState
          icon={Lock}
          title="Réservé à l’éditeur de la banque"
          action={
            canSignIn ? (
              <a className={`${ds.btn} ${ds.btnPrimary}`} href="/">
                Se connecter
              </a>
            ) : undefined
          }
        />
      </>
    )
  }

  if (showCategories) {
    return (
      <div className={styles.categories}>
        <CategoryManager
          onBack={() => {
            setShowCategories(false)
            // Relus : un thème a pu changer, et la fiche a pu enregistrer avant
            void loadQuestions()
          }}
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className={styles.loadingState} role="status">
        Chargement des extraits…
      </div>
    )
  }

  if (loadError) {
    return (
      <div className={styles.loadingState} role="alert">
        <p>
          Impossible de charger les extraits. L&apos;édition est désactivée pour éviter toute perte
          de données.
        </p>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary}`}
          onClick={() => loadQuestions()}
        >
          Réessayer
        </button>
      </div>
    )
  }

  return <QuestionEditor questions={questions} onOpenCategories={() => setShowCategories(true)} />
}
