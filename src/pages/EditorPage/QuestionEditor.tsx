import styles from '@/pages/EditorPage/QuestionEditor.module.scss'
import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { Pencil, Plus, Search, Trash2, TriangleAlert, X } from 'lucide-react'
import type { Category, Question, MediaType, CategoryInfo } from '@/types'
import { isYouTubeUrl, getYouTubeThumbnailFromUrl, getYouTubeMetadata } from '@/utils/youtube'
import { formatTimecode, isValidStartTime } from '@/utils/timecode'
import { QuestionService } from '@/services/questionService'
import { loadCategories } from '@/services/categoryService'
import {
  describeLinkIssue,
  loadLinkIssues,
  questionKey,
  restoreFromTrash,
  type LinkIssue,
} from '@/services/extractService'

interface QuestionEditorProps {
  questions: Question[]
  onClose: () => void
}

export default function QuestionEditor({ questions, onClose }: QuestionEditorProps) {
  const navigate = useNavigate()
  const location = useLocation()

  const [localQuestions, setLocalQuestions] = useState<Question[]>(questions)
  const [filterCategory, setFilterCategory] = useState<Category | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('')
  const [questionMetadata, setQuestionMetadata] = useState<
    Record<string, { title: string; thumbnailUrl: string }>
  >({})
  const [currentPage, setCurrentPage] = useState<number>(1)
  const questionsPerPage = 20
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  // Liens morts ou signalés (A-08), par clé d'extrait : un badge sur la carte, un filtre
  const [linkIssues, setLinkIssues] = useState<Record<string, LinkIssue>>({})
  const [onlyBroken, setOnlyBroken] = useState(false)
  const refreshLinkIssues = () => {
    loadLinkIssues().then(setLinkIssues)
  }
  useEffect(() => {
    refreshLinkIssues()
  }, [])

  // Chaque écriture part question par question (suppression, modification sur la page
  // d'ajout) : la liste n'écrit jamais la banque entière (A-09), un autre onglet ne
  // peut plus être écrasé.
  useEffect(() => {
    setLocalQuestions(questions)
  }, [questions])

  useEffect(() => {
    // Retour de la page d'ajout / de modification : questions importées ou question modifiée
    if (!location.state?.imported && !location.state?.updated) return
    if (location.state.updated) toast.success('Question mise à jour')
    else toast.success(`${location.state.imported} question(s) importée(s)`)
    // Recharger les questions (déjà enregistrées côté serveur : pas de sauvegarde ici)
    QuestionService.getAllQuestions()
      .then((allQuestions) => setLocalQuestions(allQuestions))
      .then(refreshLinkIssues)
      .catch(() => toast.error('Erreur lors du rechargement des questions'))
    // Nettoyer le state
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate])

  const loadCategoriesList = async () => {
    const cats = await loadCategories()
    setCategories(cats)
  }

  useEffect(() => {
    loadCategoriesList()
  }, [])

  // Debounce pour la recherche
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Réinitialiser la page quand les filtres changent
  useEffect(() => {
    setCurrentPage(1)
  }, [filterCategory, debouncedSearchQuery, onlyBroken])

  const filteredQuestions = useMemo(() => {
    let filtered = localQuestions

    // Les liens à réparer seulement (A-08)
    if (onlyBroken) filtered = filtered.filter((q) => linkIssues[questionKey(q)])

    // Filtre par catégorie
    if (filterCategory !== 'all') {
      filtered = filtered.filter((q) => {
        const questionCategories = Array.isArray(q.category) ? q.category : [q.category]
        return questionCategories.includes(filterCategory)
      })
    }

    // Filtre par recherche (réponse, URL, catégorie)
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase().trim()
      filtered = filtered.filter((q) => {
        const answerMatch = q.answer.toLowerCase().includes(query)
        const urlMatch = q.mediaUrl.toLowerCase().includes(query)
        const hintMatch = q.hint?.toLowerCase().includes(query)
        const categoryMatch = (() => {
          const questionCategories = Array.isArray(q.category) ? q.category : [q.category]
          return questionCategories.some((cat) => {
            const catInfo = categories.find((c) => c.id === cat)
            return catInfo?.name.toLowerCase().includes(query) || cat.toLowerCase().includes(query)
          })
        })()
        return answerMatch || urlMatch || hintMatch || categoryMatch
      })
    }

    return filtered
  }, [localQuestions, filterCategory, debouncedSearchQuery, categories, onlyBroken, linkIssues])

  // Calculer le nombre total de pages
  const totalPages = Math.ceil(filteredQuestions.length / questionsPerPage)

  // Charger les métadonnées YouTube pour les questions affichées
  useEffect(() => {
    const loadMetadata = async () => {
      const questionsToLoad = filteredQuestions
        .filter((q) => isYouTubeUrl(q.mediaUrl) && !questionMetadata[q.mediaUrl])
        .slice(0, 10) // Limiter à 10 requêtes simultanées pour éviter la surcharge

      if (questionsToLoad.length === 0) return

      const metadataPromises = questionsToLoad.map(async (q) => {
        try {
          const metadata = await getYouTubeMetadata(q.mediaUrl, true)
          if (metadata) {
            return { url: q.mediaUrl, metadata }
          }
        } catch (error) {
          console.error('Error loading metadata for', q.mediaUrl, error)
        }
        return null
      })

      const results = await Promise.all(metadataPromises)
      const newMetadata: Record<string, { title: string; thumbnailUrl: string }> = {}
      results.forEach((result) => {
        if (result) {
          newMetadata[result.url] = {
            title: result.metadata.title,
            thumbnailUrl: result.metadata.thumbnailUrl,
          }
        }
      })

      if (Object.keys(newMetadata).length > 0) {
        setQuestionMetadata((prev) => ({ ...prev, ...newMetadata }))
      }
    }

    loadMetadata()
  }, [filteredQuestions, questionMetadata])

  // La modification se fait sur la même page que l'ajout (VideoImportPage, mode `edit`)
  const handleEdit = (index: number) => {
    const question = filteredQuestions[index]
    if (!question) {
      toast.error('Question introuvable')
      return
    }
    navigate(`/editeur/importer?edit=${encodeURIComponent(question.id || question.mediaUrl)}`)
  }

  const handleDelete = async (index: number) => {
    const question = filteredQuestions[index]
    if (!question) {
      toast.error('Question introuvable')
      return
    }

    // Sans « Êtes-vous sûr ? » : l'extrait part à la corbeille, « Annuler » le remet (A-09)
    const key = questionKey(question)
    try {
      await QuestionService.deleteQuestion(key)
      setLocalQuestions((list) => list.filter((q) => questionKey(q) !== key))
      toast(`« ${question.answer} » est dans la corbeille (30 jours).`, {
        action: {
          label: 'Annuler',
          onClick: async () => {
            try {
              const restored = await restoreFromTrash(key)
              setLocalQuestions((list) => [...list, restored])
              toast.success(`« ${question.answer} » est revenu.`)
            } catch {
              toast.error('Impossible de le remettre : il a peut-être déjà été restauré.')
            }
          },
        },
      })
    } catch (error) {
      console.error('Erreur lors de la suppression:', error)
      const errorMessage =
        error instanceof Error
          ? error.message.includes('Failed to fetch')
            ? 'Erreur de connexion au serveur. Vérifiez votre connexion internet.'
            : error.message
          : 'Erreur inconnue lors de la suppression'
      toast.error(`Erreur lors de la suppression: ${errorMessage}`)
    }
  }

  const getCategoryLabel = (category: Category | Category[]) => {
    const categoriesArray = Array.isArray(category) ? category : [category]
    return categoriesArray
      .map((cat) => {
        const catInfo = categories.find((c) => c.id === cat)
        return catInfo ? catInfo.name : cat
      })
      .join(', ')
  }

  const getTypeLabel = (type: MediaType) => {
    const labels: Record<MediaType, string> = {
      audio: 'Audio',
      image: 'Image',
      video: 'Vidéo',
    }
    return labels[type]
  }

  // Statistiques par catégorie
  const categoryStats = useMemo(() => {
    const stats: Record<string, number> = {}
    categories.forEach((cat) => {
      stats[cat.id] = localQuestions.filter((q) => {
        const questionCategories = Array.isArray(q.category) ? q.category : [q.category]
        return questionCategories.includes(cat.id)
      }).length
    })
    return stats
  }, [localQuestions, categories])

  // Les extraits de la liste dont le lien est mort ou signalé
  const brokenCount = useMemo(
    () => localQuestions.filter((q) => linkIssues[questionKey(q)]).length,
    [localQuestions, linkIssues]
  )
  // Plus rien à réparer : le filtre s'éteint de lui-même
  useEffect(() => {
    if (brokenCount === 0) setOnlyBroken(false)
  }, [brokenCount])

  return (
    <>
      <div className={styles.editorPanel}>
        <div className={styles.panelHeader}>
          <h2>Questions</h2>
          {/* Le filtre par catégorie : une pastille par catégorie non vide, avec son nombre de
              questions ; cliquer la pastille active revient à « Toutes ». */}
          <div className={styles.editorStats} role="group" aria-label="Filtrer par catégorie">
            <button
              type="button"
              className={`${styles.statItem} ${filterCategory === 'all' ? styles.statItemActive : ''}`}
              aria-pressed={filterCategory === 'all'}
              onClick={() => setFilterCategory('all')}
            >
              <span className={styles.statCategoryName}>Toutes</span>
              <span className={styles.statValue}>{localQuestions.length}</span>
            </button>
            {categories.map((cat) => {
              const count = categoryStats[cat.id] || 0
              const active = filterCategory === cat.id
              // Une catégorie vidée pendant qu'elle filtre reste affichée pour pouvoir en sortir
              if (count === 0 && !active) return null
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`${styles.statItem} ${active ? styles.statItemActive : ''}`}
                  aria-pressed={active}
                  onClick={() => setFilterCategory(active ? 'all' : cat.id)}
                >
                  <span aria-hidden="true">{cat.emoji}</span>
                  <span className={styles.statCategoryName}>{cat.name}</span>
                  <span className={styles.statValue}>{count}</span>
                </button>
              )
            })}
          </div>
          {brokenCount > 0 && (
            <button
              type="button"
              className={`${styles.statItem} ${styles.statItemWarn} ${onlyBroken ? styles.statItemActive : ''}`}
              aria-pressed={onlyBroken}
              onClick={() => setOnlyBroken((v) => !v)}
            >
              <TriangleAlert size={15} aria-hidden="true" />
              <span className={styles.statCategoryName}>Liens à réparer</span>
              <span className={styles.statValue}>{brokenCount}</span>
            </button>
          )}
        </div>

        <div className={styles.editorFilters}>
          <label className={styles.searchLabel}>
            <Search size={18} aria-hidden="true" className={styles.searchIcon} />
            <span className="iozy-sr-only">Rechercher</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par réponse, URL, indice ou catégorie..."
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.searchClear}
                onClick={() => setSearchQuery('')}
                title="Effacer la recherche"
                aria-label="Effacer la recherche"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </label>
          <div className={styles.questionCount}>
            {filteredQuestions.length} question{filteredQuestions.length > 1 ? 's' : ''}
            {(debouncedSearchQuery || filterCategory !== 'all' || onlyBroken) && (
              <span className={styles.searchResultsInfo}>
                {' '}
                sur {localQuestions.length} total{localQuestions.length > 1 ? 'es' : 'e'}
              </span>
            )}
          </div>
        </div>

        <div className={styles.panelContent}>
          <div className={styles.panelSection}>
            <div className={styles.sectionHeader}>
              <h3>Liste des questions</h3>
              <button className={styles.addButton} onClick={() => navigate('/editeur/importer')}>
                <Plus size={18} aria-hidden="true" />
                Importer une vidéo
              </button>
            </div>

            {filteredQuestions.length === 0 ? (
              <div className={styles.noQuestionsMessage}>
                <span className={styles.noQuestionsIcon} style={{ fontSize: '48px' }}>
                  🔍
                </span>
                <p>Aucune question trouvée</p>
                {debouncedSearchQuery && (
                  <p className={styles.noQuestionsHint}>
                    Essayez de modifier votre recherche ou vos filtres
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className={styles.questionsGrid}>
                  {filteredQuestions
                    .slice((currentPage - 1) * questionsPerPage, currentPage * questionsPerPage)
                    .map((question) => {
                      const questionId = question.id || question.mediaUrl
                      // Trouver l'index réel dans filteredQuestions pour handleEdit/handleDelete
                      const realIndex = filteredQuestions.findIndex(
                        (q) =>
                          (q.id && question.id && q.id === question.id) ||
                          q.mediaUrl === question.mediaUrl
                      )
                      const metadata = questionMetadata[question.mediaUrl]
                      const thumbnailUrl =
                        metadata?.thumbnailUrl ||
                        (question.type === 'video' && isYouTubeUrl(question.mediaUrl)
                          ? getYouTubeThumbnailFromUrl(question.mediaUrl)
                          : null)
                      const videoTitle = metadata?.title
                      const linkIssue = linkIssues[questionKey(question)]

                      return (
                        <div key={questionId} className={styles.questionCardEditor}>
                          <div className={styles.questionCardHeader}>
                            <span className={styles.questionCategory}>
                              {getCategoryLabel(question.category)}
                            </span>
                            {linkIssue && (
                              <span
                                className={`${styles.linkBadge} ${linkIssue.status === 'dead' ? styles.linkBadgeDead : styles.linkBadgeReported}`}
                                title={describeLinkIssue(linkIssue).detail}
                                data-testid={`link-issue-${questionId}`}
                              >
                                <TriangleAlert size={13} aria-hidden="true" />
                                {describeLinkIssue(linkIssue).label}
                                <span className="iozy-sr-only">
                                  {' : '}
                                  {describeLinkIssue(linkIssue).detail}
                                </span>
                              </span>
                            )}
                          </div>
                          <div className={styles.questionCardBody}>
                            <div className={styles.questionMedia}>
                              {thumbnailUrl && (
                                <div className={styles.youtubeThumbnailWrapper}>
                                  <img
                                    src={thumbnailUrl}
                                    alt={videoTitle || 'YouTube thumbnail'}
                                    className={styles.youtubeThumbnailSmall}
                                    title={videoTitle || undefined}
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none'
                                    }}
                                  />
                                  {videoTitle && (
                                    <div className={styles.youtubeTitleOverlay}>
                                      <span className={styles.youtubeTitleText}>{videoTitle}</span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className={styles.questionInfoCompact}>
                              <div className={styles.questionAnswerCompact}>
                                <strong>{question.answer}</strong>
                              </div>
                              {videoTitle && videoTitle !== question.answer && (
                                <div className={styles.questionVideoTitle}>{videoTitle}</div>
                              )}
                              {question.hint && (
                                <div className={styles.questionHintCompact}>{question.hint}</div>
                              )}
                              {isValidStartTime(question.startTime) && question.startTime > 0 && (
                                <div className={styles.questionHintCompact}>
                                  Début : {formatTimecode(question.startTime)}
                                </div>
                              )}
                              {isValidStartTime(question.endTime) && (
                                <div className={styles.questionHintCompact}>
                                  Fin : {formatTimecode(question.endTime)}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className={styles.questionCardActions}>
                            <button
                              className={styles.editButtonSmall}
                              onClick={() => handleEdit(realIndex)}
                              title="Modifier"
                              aria-label={`Modifier « ${question.answer} »`}
                            >
                              <Pencil size={16} aria-hidden="true" />
                            </button>
                            <button
                              className={styles.deleteButtonSmall}
                              onClick={() => handleDelete(realIndex)}
                              title="Supprimer"
                              aria-label={`Supprimer « ${question.answer} »`}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div
                    className={styles.pagination}
                    role="navigation"
                    aria-label="Pagination des questions"
                  >
                    <button
                      className={styles.paginationButton}
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      title="Page précédente"
                      aria-label="Page précédente"
                    >
                      <span style={{ marginRight: '0.5rem', fontSize: '16px' }}>◀️</span> Précédent
                    </button>
                    <span className={styles.paginationInfo} aria-current="page">
                      Page {currentPage} sur {totalPages}
                    </span>
                    <button
                      className={styles.paginationButton}
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      title="Page suivante"
                      aria-label="Page suivante"
                    >
                      Suivant <span style={{ marginLeft: '0.5rem', fontSize: '16px' }}>▶️</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
