import editor from '@/components/editor/Editor.module.scss'
import styles from '@/pages/EditorPage/CategoryManager.module.scss'
import browse from '@/styles/shared/Browse.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import * as Dialog from '@radix-ui/react-dialog'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { Pencil, Plus, Save, Trash2, TriangleAlert, X } from 'lucide-react'
import { useState, useEffect, type CSSProperties } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  loadCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '@/services/categoryService'
import { QuestionService } from '@/services/questionService'
import BackLink from '@/components/common/BackLink'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import ThemeIcon from '@/components/common/ThemeIcon'
import { universesOf } from '@/lib/game/universes'
import type { CategoryInfo } from '@/types'
import { DEFAULT_CATEGORIES } from '@/types'
import { categorySchema, type CategoryFormData } from '@/schemas/categorySchema'

const sameName = (c: CategoryInfo, name: string) => c.name.toLowerCase() === name.toLowerCase()

/** Un thème de base ne se supprime pas : le serveur le refuse */
const isDefault = (id: string) => DEFAULT_CATEGORIES.some((c) => c.id === id)

export default function CategoryManager() {
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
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
    },
  })

  const watchedName = watch('name')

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
      toast.error('Le nom du thème ne peut pas être vide')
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
      })
      await loadCategoriesList()
      reset({ name: '' })
      setShowAddForm(false)
      toast.success('Thème créé')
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
      await updateCategory(editingId, { name: data.name })

      await loadCategoriesList()
      reset({ name: '' })
      setEditingId(null)
      toast.success('Thème modifié')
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
          toast.success('Thème supprimé')
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
          toast.error(`Erreur lors de la suppression: ${errorMessage}`)
        } finally {
          setConfirmDialog({ isOpen: false, message: '', onConfirm: () => {} })
        }
      }

      const name = categories.find((c) => c.id === categoryId)?.name ?? categoryId
      const n = questionsInCategory.length
      // Ce que deviennent ses extraits, plutôt que « irréversible » (UX-14)
      const message =
        n > 0
          ? `Il contient ${n} extrait${n > 1 ? 's, qui restent' : ', qui reste'} dans la banque.`
          : 'Il ne contient aucun extrait.'

      setConfirmDialog({
        isOpen: true,
        title: `Supprimer le thème « ${name} » ?`,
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
    })
  }

  const returnFocus = useReturnFocus()
  const cancelEdit = () => {
    reset({ name: '' })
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

  if (isLoading) {
    return <div className={styles.loadingState}>Chargement des thèmes…</div>
  }

  // Les mêmes groupes que l'accueil, le salon et la Bibliothèque
  const universes = universesOf(
    categories.map((c) => c.id),
    categories
  )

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
      <div className={browse.screen}>
        <BackLink to="/bibliotheque" label="Bibliothèque" />
        <header className={browse.head}>
          <h1 className={browse.title}>Thèmes</h1>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            onClick={() => {
              cancelEdit()
              setShowAddForm(true)
            }}
          >
            <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
            Ajouter un thème
          </button>
        </header>

        <Dialog.Root
          open={showAddForm || editingId !== null}
          onOpenChange={(open) => !open && cancelEdit()}
        >
          <Dialog.Portal>
            <Dialog.Overlay className={styles.modalOverlay}>
              <Dialog.Content
                className={styles.modalContent}
                aria-describedby={undefined}
                {...returnFocus}
              >
                <div className={styles.modalHeader}>
                  <Dialog.Title>
                    {editingId !== null ? 'Modifier le thème' : 'Nouveau thème'}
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
                        Nom du thème *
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

                    <div className={styles.formActions}>
                      <button
                        type="submit"
                        className={styles.submitButton}
                        disabled={isSubmitting || !!errors.name}
                        title={errors.name ? 'Corrige les erreurs du formulaire' : ''}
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

        <div className={styles.universes}>
          {universes.map(({ id, name, Icon, tone, categories: ids }) => (
            <section key={id} className={browse.panel} aria-labelledby={`univers-${id}`}>
              <h2
                id={`univers-${id}`}
                className={`${browse.subtitle} ${styles.universeName}`}
                style={{ '--tone': tone } as CSSProperties}
              >
                <Icon size={22} aria-hidden="true" />
                {name}
              </h2>
              <ul className={styles.themes}>
                {ids.map((themeId) => {
                  const category = categories.find((c) => c.id === themeId)!
                  return (
                    <li key={themeId}>
                      <ThemeIcon categoryId={themeId} size={20} />
                      <span>{category.name}</span>
                      <button
                        type="button"
                        className={editor.iconButton}
                        onClick={() => handleEdit(category)}
                        title="Modifier"
                        aria-label={`Modifier « ${category.name} »`}
                      >
                        <Pencil size={18} aria-hidden="true" />
                      </button>
                      {!isDefault(themeId) && (
                        <button
                          type="button"
                          className={`${editor.iconButton} ${styles.remove}`}
                          onClick={() => handleDelete(themeId)}
                          title="Supprimer"
                          aria-label={`Supprimer « ${category.name} »`}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
