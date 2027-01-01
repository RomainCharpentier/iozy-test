import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { Check, Trash2, X } from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { plain } from '@/lib/bank/rows'
import { UNIVERSES, groupOf } from '@/lib/game/universes'
import { errorText } from '@/pages/LibraryPage/useLibrary'
import { categorySchema } from '@/schemas/categorySchema'
import {
  createCategory,
  deleteCategory,
  updateCategory,
  type ThemeExtracts,
} from '@/services/categoryService'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'

/** Où ranger un thème : les univers du jeu, ou à part */
const GROUPS = [...UNIVERSES.map(({ id, name }) => ({ id, name })), { id: '', name: 'À part' }]

interface ThemeDialogProps {
  infos: CategoryInfo[]
  /** Le thème à modifier ; aucun : en créer un */
  id?: Category
  /** L'univers où on était */
  group?: string
  /** Le thème enregistré ; rien s'il est supprimé */
  onDone: (id?: Category) => void
  onClose: () => void
}

/** Un thème de la banque : son nom et son univers, à créer, changer ou supprimer */
export default function ThemeDialog({
  infos,
  id,
  group: first = '',
  onDone,
  onClose,
}: ThemeDialogProps) {
  const theme = infos.find((info) => info.id === id)
  const [name, setName] = useState(theme?.name ?? '')
  const [group, setGroup] = useState(
    id ? groupOf(id, infos) : GROUPS.some((g) => g.id === first) ? first : ''
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Le thème a des extraits : ils partent avec lui, à confirmer */
  const [loss, setLoss] = useState<ThemeExtracts | null>(null)
  const returnFocus = useReturnFocus()

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    try {
      await task()
    } catch (reason) {
      toast.error(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = categorySchema.safeParse({ name: name.trim(), group })
    if (!parsed.success) return setError(parsed.error.issues[0].message)
    const wanted = parsed.data.name
    // L'identifiant d'un thème ne change jamais : ses extraits et les parties jouées y tiennent
    const slug = plain(wanted)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    if (!slug) return setError('Ce nom n’a ni lettre ni chiffre.')
    // Le jeu lit le genre d'un thème dans son identifiant : « musique-rap » a des artistes
    const isDefault = DEFAULT_CATEGORIES.some((one) => one.id === slug)
    const newId = group && !isDefault ? `${group}-${slug}` : slug
    const twin = infos.find(
      (info) =>
        info.id !== id &&
        (info.name.toLowerCase() === wanted.toLowerCase() || (!id && info.id === newId))
    )
    if (twin) return setError(`« ${twin.name} » existe déjà.`)
    void run(async () => {
      if (id) await updateCategory(id, { name: wanted, group })
      else await createCategory({ id: newId, name: wanted, group })
      toast.success(`« ${wanted} » enregistré`)
      onDone(id ?? newId)
    })
  }

  const remove = (withQuestions = false) =>
    run(async () => {
      if (!id) return
      const extracts = await deleteCategory(id, withQuestions)
      if (extracts) return setLoss(extracts)
      toast.success(`« ${theme?.name} » supprimé`)
      onDone()
    })

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay}>
          <Dialog.Content
            className={styles.dialog}
            data-small
            aria-describedby={undefined}
            {...returnFocus}
          >
            <header>
              <Dialog.Title>{id ? 'Modifier le thème' : 'Nouveau thème'}</Dialog.Title>
              <Dialog.Close className={editor.iconButton} aria-label="Fermer">
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
            </header>
            <form className={editor.form} onSubmit={submit}>
              <div className={editor.field}>
                <label htmlFor="theme-name" className={editor.label}>
                  Nom
                </label>
                <input
                  id="theme-name"
                  type="text"
                  className={editor.input}
                  value={name}
                  autoComplete="off"
                  aria-invalid={!!error}
                  aria-describedby={error ? 'theme-error' : undefined}
                  onChange={(event) => {
                    setName(event.target.value)
                    setError(null)
                  }}
                />
                {error && (
                  <small id="theme-error" role="alert" className={editor.fieldError}>
                    {error}
                  </small>
                )}
              </div>
              <div className={editor.chips} role="group" aria-label="Univers">
                {GROUPS.map((one) => (
                  <button
                    key={one.id}
                    type="button"
                    className={editor.chip}
                    aria-pressed={group === one.id}
                    onClick={() => setGroup(one.id)}
                  >
                    {one.name}
                  </button>
                ))}
              </div>
              <footer>
                {id && (
                  <button
                    type="button"
                    className={styles.remove}
                    disabled={busy}
                    onClick={() => void remove()}
                  >
                    <Trash2 size={18} aria-hidden="true" />
                    Supprimer
                  </button>
                )}
                <button
                  type="submit"
                  className={`${ds.btn} ${ds.btnPrimary}`}
                  disabled={busy || !name.trim()}
                >
                  <Check size={18} strokeWidth={3} aria-hidden="true" />
                  Enregistrer
                </button>
              </footer>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
      {loss && (
        <ConfirmDialog
          isOpen
          title={`Supprimer « ${theme?.name} » et ses extraits ?`}
          message={describeLoss(loss)}
          confirmText="Supprimer"
          cancelText="Garder"
          onConfirm={() => {
            setLoss(null)
            void remove(true)
          }}
          onCancel={() => setLoss(null)}
        />
      )}
    </Dialog.Root>
  )
}

/** Ce qui part avec le thème, et ce qui reste */
function describeLoss({ count, shared }: ThemeExtracts): string {
  const some = (n: number) => `${n} extrait${n > 1 ? 's' : ''}`
  return [
    count > 0 && `${some(count)} à la corbeille avec lui.`,
    shared > 0 && `${some(shared)} gardé${shared > 1 ? 's' : ''} dans un autre thème.`,
  ]
    .filter(Boolean)
    .join(' ')
}
