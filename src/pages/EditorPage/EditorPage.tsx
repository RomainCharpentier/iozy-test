import styles from '@/pages/EditorPage/EditorPage.module.scss'
import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { QuestionService } from '@/services/questionService'
import { canEditBank } from '@/services/bankService'
import type { Question } from '@/types'
import QuestionEditor from '@/pages/EditorPage/QuestionEditor'
import CategoryManager from '@/pages/EditorPage/CategoryManager'
import BackLink from '@/components/common/BackLink'
import { FolderOpen, ListMusic, Lock } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import ds from '@/styles/shared/DesignSystem.module.scss'

type EditorTab = 'questions' | 'categories'

export default function EditorPage() {
  const navigate = useNavigate()
  const [questions, setQuestions] = useState<Question[]>([])
  const [isLoading, setIsLoading] = useState(true)
  // Si le chargement échoue, l'éditeur n'est pas affiché : aucune sauvegarde possible
  const [loadError, setLoadError] = useState<string | null>(null)
  // La banque est réservée à qui peut l'éditer (A-12) : les autres voient pourquoi
  const [isReserved, setIsReserved] = useState(false)
  const [activeTab, setActiveTab] = useState<EditorTab>('questions')
  const [categoriesVersion, setCategoriesVersion] = useState(0)

  useEffect(() => {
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
        icon: '⚠️',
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
          detail="Les extraits et leurs réponses ne se montrent qu’à qui les écrit : connecte-toi à ton compte Iozy pour en ajouter ou en modifier."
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

  return (
    <>
      <BackLink to="/" label="Jouer" />

      <div className={styles.editorContainer}>
        <div className={styles.editorTabs} role="tablist" aria-label="Sections de l'éditeur">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'questions'}
            className={`${styles.editorTab} ${activeTab === 'questions' ? styles.active : ''}`}
            onClick={() => setActiveTab('questions')}
          >
            <ListMusic size={16} aria-hidden="true" />
            Questions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'categories'}
            className={`${styles.editorTab} ${activeTab === 'categories' ? styles.active : ''}`}
            onClick={() => setActiveTab('categories')}
          >
            <FolderOpen size={16} aria-hidden="true" />
            Catégories
          </button>
        </div>

        <div className={styles.editorContentWrapper}>
          {activeTab === 'categories' ? (
            <CategoryManager
              onClose={() => setActiveTab('questions')}
              onCategoriesChange={() => {
                setCategoriesVersion((v) => v + 1)
                loadQuestions()
              }}
            />
          ) : isLoading ? (
            <div className={styles.loadingState} role="status">
              Chargement des questions…
            </div>
          ) : loadError ? (
            <div className={styles.loadingState} role="alert">
              <p>
                Impossible de charger les questions. L&apos;édition est désactivée pour éviter toute
                perte de données.
              </p>
              <button type="button" className={styles.editorTab} onClick={() => loadQuestions()}>
                Réessayer
              </button>
            </div>
          ) : (
            <QuestionEditor
              key={categoriesVersion}
              questions={questions}
              onClose={() => navigate('/')}
            />
          )}
        </div>
      </div>
    </>
  )
}
