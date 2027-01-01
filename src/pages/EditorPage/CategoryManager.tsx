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
  type ThemeExtracts,
} from '@/services/categoryService'
import BackLink from '@/components/common/BackLink'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import ThemeIcon from '@/components/common/ThemeIcon'
import { groupOf, UNIVERSES, universesOf } from '@/lib/game/universes'
import type { CategoryInfo } from '@/types'
import { DEFAULT_CATEGORIES } from '@/types'
import { categorySchema, type CategoryFormData } from '@/schemas/categorySchema'

const sameName = (c: CategoryInfo, name: string) => c.name.toLowerCase() === name.toLowerCase()

const isDefault = (id: string) => DEFAULT_CATEGORIES.some((c) => c.id === id)

const EMPTY: CategoryFormData = { name: '', group: '' }

/** Où ranger un thème : les univers du jeu, ou à part */
const GROUPS = [...UNIVERSES.map(({ id, name }) => ({ id, name })), { id: '', name: 'À part' }]

export default function CategoryManager() {
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  /** Le thème à supprimer a des extraits : ils partent avec lui, à confirmer */
  const [confirming, setConfirming] = useState<({ category: CategoryInfo } & ThemeExtracts) | null>(
    null
  )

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
    defaultValues: EMPTY,
  })

  const watchedName = watch('name')
  const watchedGroup = watch('group')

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
    const plainId = generateIdFromName(data.name)
    if (!plainId) {
      toast.error('Le nom du thème ne peut pas être vide')
      return
    }
    // Le jeu lit le genre d'un thème dans son identifiant : « musique-rap » a des artistes
    const generatedId = data.group && !isDefault(plainId) ? `${data.group}-${plainId}` : plainId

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
        group: data.group,
      })
      await loadCategoriesList()
      reset(EMPTY)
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
      await updateCategory(editingId, { name: data.name, group: data.group })

      await loadCategoriesList()
      reset(EMPTY)
      setEditingId(null)
      toast.success('Thème modifié')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
      toast.error(`Erreur lors de la mise à jour: ${errorMessage}`)
    }
  }

  const handleDelete = async (category: CategoryInfo, withQuestions = false) => {
    try {
      const extracts = await deleteCategory(category.id, withQuestions)
      if (extracts) return setConfirming({ category, ...extracts })
      await loadCategoriesList()
      toast.success('Thème supprimé')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue'
      toast.error(`Erreur lors de la suppression: ${errorMessage}`)
    }
  }

  const handleEdit = (category: CategoryInfo) => {
    setEditingId(category.id)
    setShowAddForm(false)
    reset({ name: category.name, group: groupOf(category.id, categories) })
  }

  const handleAdd = (group: string) => {
    setEditingId(null)
    reset({ name: '', group })
    setShowAddForm(true)
  }

  const returnFocus = useReturnFocus()
  const cancelEdit = () => {
    reset(EMPTY)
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
      {confirming && (
        <ConfirmDialog
          isOpen
          title={`Supprimer « ${confirming.category.name} » et ses extraits ?`}
          message={describeLoss(confirming)}
          confirmText="Supprimer"
          cancelText="Garder"
          onConfirm={() => {
            setConfirming(null)
            void handleDelete(confirming.category, true)
          }}
          onCancel={() => setConfirming(null)}
          variant="danger"
        />
      )}
      <div className={browse.screen}>
        <BackLink to="/bibliotheque" label="Bibliothèque" />
        <header className={browse.head}>
          <h1 className={browse.title}>Thèmes</h1>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            onClick={() => handleAdd('')}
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

                    <div
                      className={`${editor.chips} ${styles.groups}`}
                      role="group"
                      aria-label="Groupe"
                    >
                      {GROUPS.map(({ id, name }) => (
                        <button
                          key={id}
                          type="button"
                          className={editor.chip}
                          aria-pressed={watchedGroup === id}
                          onClick={() => setValue('group', id)}
                        >
                          {name}
                        </button>
                      ))}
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
              <header className={styles.universeHead} style={{ '--tone': tone } as CSSProperties}>
                <Icon size={22} aria-hidden="true" />
                <h2 id={`univers-${id}`} className={browse.subtitle}>
                  {name}
                </h2>
                {UNIVERSES.some((u) => u.id === id) && (
                  <button
                    type="button"
                    className={editor.iconButton}
                    onClick={() => handleAdd(id)}
                    title="Ajouter un thème"
                    aria-label={`Ajouter un thème dans « ${name} »`}
                  >
                    <Plus size={20} aria-hidden="true" />
                  </button>
                )}
              </header>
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
                      <button
                        type="button"
                        className={`${editor.iconButton} ${styles.remove}`}
                        onClick={() => void handleDelete(category)}
                        title="Supprimer"
                        aria-label={`Supprimer « ${category.name} »`}
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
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

/** Ce qui part avec le thème, et ce qui reste */
function describeLoss({ count, shared }: ThemeExtracts): string {
  const some = (n: number) => `${n} extrait${n > 1 ? 's' : ''}`
  return [
    count > 0 && `${some(count)} supprimé${count > 1 ? 's' : ''} avec lui.`,
    shared > 0 && `${some(shared)} gardé${shared > 1 ? 's' : ''} dans un autre thème.`,
  ]
    .filter(Boolean)
    .join(' ')
}
