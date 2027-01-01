import editor from '@/components/editor/Editor.module.scss'
import styles from '@/pages/EditorPage/CategoryManager.module.scss'
import * as Dialog from '@radix-ui/react-dialog'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { ArrowLeft, Pencil, Plus, Save, Trash2, TriangleAlert, X } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  loadCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '@/services/categoryService'
import { ALL_EMOJIS, EMOJI_CATEGORIES, getEmojisByGroup } from '@/utils/emojiList'
import { QuestionService } from '@/services/questionService'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import type { CategoryInfo } from '@/types'
import { DEFAULT_CATEGORIES } from '@/types'
import { categorySchema, type CategoryFormData } from '@/schemas/categorySchema'

interface CategoryManagerProps {
  onBack: () => void
}

const sameName = (c: CategoryInfo, name: string) => c.name.toLowerCase() === name.toLowerCase()

export default function CategoryManager({ onBack }: CategoryManagerProps) {
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [iconSearch, setIconSearch] = useState('')
  const [emojiCategory, setEmojiCategory] = useState<string>('all')
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title?: string
    message: string
    onConfirm: () => void
  }>({
    isOpen: false,
    message: '',
    onConfirm: () => {},
  })

  // React Hook Form
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
    reset,
  } = useForm<CategoryFormData>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      emoji: '🎵',
    },
  })

  const watchedName = watch('name')
  const watchedEmoji = watch('emoji')

  /**
   * Génère un ID à partir d'un nom de catégorie
   * Convertit en minuscules, remplace les espaces par des tirets, supprime les caractères spéciaux
   */
  const generateIdFromName = (name: string): string => {
    if (!name || name.trim() === '') {
      return ''
    }
    return name
      .toLowerCase()
      .normalize('NFD') // Décompose les caractères accentués
      .replace(/[\u0300-\u036f]/g, '') // Supprime les accents
      .replace(/[^a-z0-9\s-]/g, '') // Garde seulement lettres, chiffres, espaces et tirets
      .trim()
      .replace(/\s+/g, '-') // Remplace les espaces par des tirets
      .replace(/-+/g, '-') // Remplace les tirets multiples par un seul
      .replace(/^-|-$/g, '') // Supprime les tirets en début et fin
  }

  useEffect(() => {
    loadCategoriesList()
  }, [])

  const loadCategoriesList = async () => {
    try {
      setIsLoading(true)
      const cats = await loadCategories()
      setCategories(cats.length > 0 ? cats : DEFAULT_CATEGORIES)
    } catch (error) {
      console.error('Erreur:', error)
      setCategories(DEFAULT_CATEGORIES)
    } finally {
      setIsLoading(false)
    }
  }

  const onSubmit = async (data: CategoryFormData) => {
    const generatedId = generateIdFromName(data.name)
    if (!generatedId) {
      toast.error('Le nom de la catégorie ne peut pas être vide')
      return
    }

    // Vérifier l'unicité
    // Le nom aussi : un thème renommé garde l'identifiant de son ancien nom
    const existingCategory = categories.find((c) => c.id === generatedId || sameName(c, data.name))
    if (existingCategory) {
      toast.error(`« ${existingCategory.name} » existe déjà. Choisis un autre nom.`)
      return
    }

    try {
      await createCategory({
        id: generatedId,
        name: data.name,
        emoji: data.emoji,
      })
      await loadCategoriesList()
      reset()
      setShowAddForm(false)
      toast.success('Catégorie créée avec succès')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
      toast.error(`Erreur lors de la création: ${errorMessage}`)
    }
  }

  const onUpdate = async (data: CategoryFormData) => {
    if (!editingId) {
      toast.error("Erreur: ID d'édition invalide")
      return
    }

    try {
      // L'identifiant reste : les extraits, les succès et les parties enregistrées y tiennent
      if (categories.some((c) => c.id !== editingId && sameName(c, data.name))) {
        toast.error(`« ${data.name} » existe déjà. Choisis un autre nom.`)
        return
      }
      await updateCategory(editingId, { name: data.name, emoji: data.emoji })

      await loadCategoriesList()
      reset()
      setEditingId(null)
      toast.success('Catégorie mise à jour avec succès')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
      toast.error(`Erreur lors de la mise à jour: ${errorMessage}`)
    }
  }

  const handleDelete = async (categoryId: string) => {
    try {
      const allQuestions = await QuestionService.getAllQuestions()
      const questionsInCategory = allQuestions.filter((q) => {
        const questionCategories = Array.isArray(q.category) ? q.category : [q.category]
        return questionCategories.includes(categoryId)
      })

      const handleConfirm = async () => {
        try {
          await deleteCategory(categoryId)
          await loadCategoriesList()
          toast.success('Catégorie supprimée avec succès')
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
          toast.error(`Erreur lors de la suppression: ${errorMessage}`)
        } finally {
          setConfirmDialog({ isOpen: false, message: '', onConfirm: () => {} })
        }
      }

      const name = categories.find((c) => c.id === categoryId)?.name ?? categoryId
      const n = questionsInCategory.length
      // Ce qui est perdu, plutôt que « irréversible » (UX-14)
      const message =
        n > 0
          ? `Elle contient ${n} question${n > 1 ? 's' : ''}, supprimée${n > 1 ? 's' : ''} avec elle.`
          : 'Elle ne contient aucune question : seul le thème disparaît.'

      setConfirmDialog({
        isOpen: true,
        title: `Supprimer la catégorie « ${name} » ?`,
        message,
        onConfirm: handleConfirm,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
      toast.error(`Erreur lors de la suppression: ${errorMessage}`)
    }
  }

  const handleEdit = (category: CategoryInfo) => {
    setEditingId(category.id)
    setShowAddForm(false)
    reset({
      name: category.name,
      emoji: category.emoji,
    })
  }

  const returnFocus = useReturnFocus()
  const cancelEdit = () => {
    reset()
    setIconSearch('')
    setEmojiCategory('all')
    setEditingId(null)
    setShowAddForm(false)
  }

  // Validation personnalisée pour l'unicité du nom
  useEffect(() => {
    if (!watchedName || (!showAddForm && editingId === null)) return

    const existingCategory = categories.find(
      (c) =>
        c.name.toLowerCase() === watchedName.toLowerCase() && (!editingId || c.id !== editingId)
    )

    if (existingCategory) {
      setValue('name', watchedName, { shouldValidate: true })
    }
  }, [watchedName, categories, showAddForm, editingId, setValue])

  const filteredEmojis = (
    emojiCategory === 'all' ? ALL_EMOJIS : getEmojisByGroup(emojiCategory)
  ).filter((emoji) => iconSearch === '' || emoji === iconSearch)

  if (isLoading) {
    return <div className={styles.loadingState}>Chargement des catégories…</div>
  }

  return (
    <>
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText="Supprimer"
        cancelText="Garder"
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog({ isOpen: false, message: '', onConfirm: () => {} })}
        variant="danger"
      />
      <div className={editor.panel}>
        <div className={styles.panelHeader}>
          <button
            type="button"
            className={editor.iconButton}
            onClick={onBack}
            aria-label="Revenir à la bibliothèque"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <h1>Catégories</h1>
          <button
            className={styles.addButton}
            onClick={() => {
              cancelEdit()
              setShowAddForm(true)
            }}
          >
            <Plus size={16} aria-hidden="true" /> Ajouter une catégorie
          </button>
        </div>

        <Dialog.Root
          open={showAddForm || editingId !== null}
          onOpenChange={(open) => !open && cancelEdit()}
        >
          <Dialog.Portal>
            <Dialog.Overlay className={styles.modalOverlay}>
              <Dialog.Content
                className={`${styles.modalContent} ${styles.editorFormModal}`}
                aria-describedby={undefined}
                {...returnFocus}
              >
                <div className={styles.modalHeader}>
                  <Dialog.Title>
                    {editingId !== null ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
                  </Dialog.Title>
                  <button
                    className={styles.closeButton}
                    onClick={cancelEdit}
                    title="Fermer"
                    aria-label="Fermer"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
                <div className={styles.modalBody}>
                  <form
                    className={styles.categoryForm}
                    onSubmit={handleSubmit(editingId !== null ? onUpdate : onSubmit)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault()
                        handleSubmit(editingId !== null ? onUpdate : onSubmit)()
                      }
                    }}
                  >
                    <div className={styles.formGroup}>
                      <label>
                        Nom de la catégorie *
                        <input
                          type="text"
                          {...register('name')}
                          placeholder="ex: Musique française"
                          className={errors.name ? styles.inputError : ''}
                        />
                        {errors.name && (
                          <div className={styles.youtubeErrorMessage}>
                            <TriangleAlert
                              size={16}
                              className={styles.errorIcon}
                              aria-hidden="true"
                            />
                            <span>{errors.name.message}</span>
                          </div>
                        )}
                      </label>
                    </div>

                    <div className={styles.formGroup}>
                      <label>
                        Emoji *
                        <div className={styles.emojiSelector}>
                          <div className={styles.emojiSearchWrapper}>
                            <select
                              className={styles.emojiCategorySelect}
                              value={emojiCategory}
                              onChange={(e) => setEmojiCategory(e.target.value)}
                            >
                              <option value="all">Toutes les catégories</option>
                              {Object.keys(EMOJI_CATEGORIES).map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              className={styles.emojiSearchInput}
                              placeholder="Rechercher un emoji..."
                              value={iconSearch}
                              onChange={(e) => setIconSearch(e.target.value)}
                            />
                          </div>
                          <div className={styles.emojisGrid}>
                            {filteredEmojis.map((emoji) => {
                              const isSelected = watchedEmoji === emoji
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  className={`${styles.emojiOption} ${isSelected ? styles.selected : ''}`}
                                  onClick={() => {
                                    setValue('emoji', emoji, { shouldValidate: true })
                                  }}
                                  title={emoji}
                                >
                                  <span style={{ fontSize: '24px' }}>{emoji}</span>
                                </button>
                              )
                            })}
                          </div>
                          {watchedEmoji && (
                            <div className={styles.selectedIconPreview}>
                              Emoji sélectionné:{' '}
                              <span style={{ fontSize: '32px' }}>{watchedEmoji}</span>
                            </div>
                          )}
                          {errors.emoji && (
                            <div
                              className={`${styles.youtubeErrorMessage} ${styles.fieldErrorInline}`}
                            >
                              <TriangleAlert
                                size={16}
                                className={styles.errorIcon}
                                aria-hidden="true"
                              />
                              <span>{errors.emoji.message}</span>
                            </div>
                          )}
                        </div>
                      </label>
                    </div>

                    <div className={styles.formActions}>
                      <button
                        type="submit"
                        className={styles.submitButton}
                        disabled={isSubmitting || !!errors.name || !!errors.emoji}
                        title={
                          errors.name || errors.emoji ? 'Corrige les erreurs du formulaire' : ''
                        }
                      >
                        {isSubmitting ? (
                          'Chargement…'
                        ) : editingId !== null ? (
                          <>
                            <Save size={16} aria-hidden="true" /> Mettre à jour
                          </>
                        ) : (
                          <>
                            <Plus size={16} aria-hidden="true" /> Ajouter
                          </>
                        )}
                      </button>
                      <button type="button" className={styles.cancelButton} onClick={cancelEdit}>
                        Annuler
                      </button>
                    </div>
                  </form>
                </div>
              </Dialog.Content>
            </Dialog.Overlay>
          </Dialog.Portal>
        </Dialog.Root>

        <div className={styles.panelContent}>
          <div>
            <div className={styles.categoriesGridManager}>
              {categories.map((category) => (
                <div key={category.id} className={styles.categoryCardManager}>
                  <div className={styles.categoryDisplay}>
                    <span className={styles.categoryEmojiLarge} style={{ fontSize: '32px' }}>
                      {category.emoji}
                    </span>
                    <div className={styles.categoryInfoManager}>
                      <div className={styles.categoryNameManager}>{category.name}</div>
                    </div>
                  </div>
                  <div className={styles.categoryActionsManager}>
                    <button
                      className={styles.editButtonSmall}
                      onClick={() => handleEdit(category)}
                      title="Modifier"
                      aria-label={`Modifier « ${category.name} »`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      className={styles.deleteButtonSmall}
                      onClick={() => handleDelete(category.id)}
                      title="Supprimer"
                      aria-label={`Supprimer « ${category.name} »`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
