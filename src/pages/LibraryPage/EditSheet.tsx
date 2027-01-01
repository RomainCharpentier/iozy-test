import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import library from '@/pages/LibraryPage/LibraryPage.module.scss'
import styles from '@/pages/LibraryPage/EditSheet.module.scss'
import { useEffect, useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Check, Flag, Scissors, Trash2, Unlink, X } from 'lucide-react'
import type { CategoryInfo, Question } from '@/types'
import AnswerSuggestions from '@/components/editor/AnswerSuggestions'
import ExtractForm from '@/components/editor/ExtractForm'
import ExtractPreview from '@/components/editor/ExtractPreview'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import { useUnsavedGuard } from '@/components/editor/useUnsavedGuard'
import {
  draftError,
  draftOf,
  fillEmpty,
  isSwapped,
  kindOf,
  pickSuggestion,
  questionOf,
  rangeLabel,
  subtitleOf,
  videoIdOf,
  watchUrlOf,
  withVideo,
  withVideoYear,
  type ExtractDraft,
} from '@/components/editor/extractDraft'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { getYouTubeInfo, getYouTubeMetadata, isYouTubeUrl, looksStill } from '@/utils/youtube'
import { QuestionService } from '@/services/questionService'
import {
  clearLinkIssue,
  describeLinkIssue,
  questionKey,
  restoreFromTrash,
  type LinkIssue,
} from '@/services/extractService'

/** La saisie en cours : le « Précédent » du navigateur ne la perd pas */
let kept: { key: string; draft: ExtractDraft } | null = null
export const keptKey = () => kept?.key ?? null
export const forgetDraft = () => {
  kept = null
}

const VIDEO_MISSING = 'Vidéo introuvable, ou interdite hors de YouTube.'

interface EditSheetProps {
  question: Question
  /** La banque : ses artistes, ses styles, proposés dans les champs */
  bank: Question[]
  categories: CategoryInfo[]
  issue?: LinkIssue
  /** « Compléter avec l'IA » : la fiche se remplit toute seule, la personne enregistre */
  auto: boolean
  /** L'extrait d'après, dans une liste à traiter */
  onNext?: () => void
  onSaved: (saved: Question, swapped: boolean) => void
  /** « C'est bon » : l'extrait reste tel quel, plus rien à revoir */
  onCleared: () => void
  onRemoved: (question: Question) => void
  onRestored: (question: Question) => void
  /** L'œuvre d'où l'on vient : la flèche y revient */
  back?: { title: string; onClick: () => void }
  /** Une fois enregistré */
  onDone: () => void
  /** La croix : retour à la Bibliothèque */
  onClose: () => void
}

/** La fiche d'un extrait, par-dessus la Bibliothèque. À recréer (`key`) par extrait. */
export default function EditSheet({
  question,
  bank,
  categories,
  issue: linkIssue,
  auto,
  onNext,
  onSaved,
  onCleared,
  onRemoved,
  onRestored,
  back,
  onDone,
  onClose,
}: EditSheetProps) {
  const key = questionKey(question)
  const returnFocus = useReturnFocus()
  const [draft, setDraft] = useState(kept?.key === key ? kept.draft : null)
  const [videoTitle, setVideoTitle] = useState<{ url: string; title: string | null } | null>(null)
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)

  const base = useMemo(() => draftOf(question), [question])
  const shown = draft ?? base
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(base)
  useEffect(() => {
    kept = dirty && draft ? { key, draft } : null
  }, [key, draft, dirty])

  // Le titre de la vidéo : la base des propositions
  const videoId = videoIdOf(shown.mediaUrl)
  const swapped = isSwapped(shown, question)
  const mediaUrl = swapped ? videoId && watchUrlOf(videoId) : question.mediaUrl
  useEffect(() => {
    if (!mediaUrl || !isYouTubeUrl(mediaUrl)) return
    let cancelled = false
    void getYouTubeMetadata(mediaUrl)
      .catch(() => null)
      .then((metadata) => {
        if (!cancelled) setVideoTitle({ url: mediaUrl, title: metadata?.title ?? null })
      })
    return () => {
      cancelled = true
    }
  }, [mediaUrl])

  const { guard, dialog } = useUnsavedGuard(dirty, () => {
    setDraft(null)
    forgetDraft()
  })

  const save = async (thenNext?: () => void) => {
    if (saving) return
    if (dirty) {
      const error = draftError(shown) ?? (swapped && !videoId ? 'Lien YouTube invalide.' : null)
      if (error) {
        toast.error(error)
        return
      }
      setSaving(true)
      try {
        if (swapped && mediaUrl && !(await getYouTubeMetadata(mediaUrl))) {
          toast.error(VIDEO_MISSING)
          return
        }
        const saved = await QuestionService.updateQuestion(
          key,
          questionOf(shown, categories, question)
        )
        setDraft(null)
        forgetDraft()
        onSaved(saved, swapped)
        toast.success(`« ${saved.answer} » est enregistré.`)
      } catch (error) {
        // Modifié ailleurs depuis l'ouverture : on ne l'écrase pas (A-09), la saisie reste là
        if (QuestionService.isConflict(error)) {
          toast.error('Cet extrait a été modifié ailleurs entre-temps.', {
            description:
              'Rien n’a été écrasé. Recharge pour partir de la dernière version (copie ta saisie avant).',
            duration: 20000,
            action: { label: 'Recharger', onClick: () => window.location.reload() },
          })
        } else {
          toast.error(errorText(error))
        }
        return
      } finally {
        setSaving(false)
      }
    }
    ;(thenNext ?? onDone)()
  }

  const remove = async () => {
    // Sans « Êtes-vous sûr ? » : l'extrait part à la corbeille, « Annuler » le remet (A-09)
    try {
      await QuestionService.deleteQuestion(key)
      forgetDraft()
      onRemoved(question)
      toast(`« ${question.answer} » est dans la corbeille (30 jours).`, {
        action: {
          label: 'Annuler',
          onClick: async () => {
            try {
              onRestored(await restoreFromTrash(key))
              toast.success(`« ${question.answer} » est revenu.`)
            } catch {
              toast.error('Impossible de le remettre : il a peut-être déjà été restauré.')
            }
          },
        },
      })
    } catch (error) {
      toast.error(errorText(error))
    }
  }

  const clearIssue = async () => {
    try {
      await clearLinkIssue(key)
      onCleared()
      ;(onNext ?? onDone)()
    } catch (error) {
      toast.error(errorText(error))
    }
  }

  const change = (patch: Partial<ExtractDraft>) =>
    setDraft((current) => ({ ...(current ?? base), ...patch }))

  const changeVideo = (url: string) => {
    const patch = withVideo(url, question, shown)
    change(patch)
    const id = videoIdOf(url)
    if (!id || !isSwapped(patch, question)) return
    const video = watchUrlOf(id)
    void Promise.all([getYouTubeMetadata(video), getYouTubeInfo(video)]).then(([metadata, info]) =>
      setDraft((current) =>
        // Le lien a pu changer encore, ou la fiche se fermer
        current && videoIdOf(current.mediaUrl) === id
          ? withVideoYear(
              {
                ...current,
                duration: current.duration ?? info.duration,
                loudness: current.loudness ?? info.loudness,
                still: current.still || looksStill(metadata?.title ?? ''),
                videoYear: info.videoYear,
              },
              kindOf(current.categories, categories)
            )
          : current
      )
    )
  }

  const issue = swapped ? undefined : linkIssue
  const knownTitle = videoTitle?.url === mediaUrl ? videoTitle : null
  const title = knownTitle ? knownTitle.title || question.answer : ''

  return (
    <Dialog.Root open onOpenChange={(open) => !open && guard(onClose)}>
      <Dialog.Portal>
        <Dialog.Overlay className={library.overlay} />
        <Dialog.Content
          className={styles.dialog}
          aria-describedby={undefined}
          data-testid="edit"
          {...returnFocus}
          onEscapeKeyDown={(event) => {
            // Échap ferme d'abord ce qui est ouvert dans la fiche
            if (picking) setPicking(false)
            else if (document.activeElement?.getAttribute('aria-expanded') !== 'true') return
            event.preventDefault()
          }}
          onInteractOutside={(event) => {
            // « Annuler », « Recharger » : un toast n'est pas un clic à côté
            if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault()
          }}
        >
          {dialog}
          {picking && videoId && (
            <ExtractRangePicker
              videoId={videoId}
              title={shown.answer}
              subtitle={subtitleOf(shown)}
              range={shown}
              onCancel={() => setPicking(false)}
              onKeep={(range) => {
                change(range)
                setPicking(false)
              }}
            />
          )}
          <div className={`${editor.panel} ${styles.sheet}`} hidden={picking}>
            <Dialog.Close className={`${library.close} ${styles.close}`} aria-label="Fermer">
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
            {back && (
              <button
                type="button"
                className={`${editor.iconButton} ${styles.back}`}
                onClick={() => guard(back.onClick)}
                aria-label={`Revenir à « ${back.title} »`}
              >
                <ArrowLeft size={20} aria-hidden="true" />
              </button>
            )}
            <div className={styles.scroll}>
              <div className={styles.head}>
                <ExtractPreview key={videoId} videoId={videoId} draft={shown} />
                <div className={styles.headText}>
                  <Dialog.Title>{shown.answer || 'Sans réponse'}</Dialog.Title>
                  <p>{subtitleOf(shown)}</p>
                  <AnswerSuggestions
                    title={title}
                    categories={shown.categories}
                    answer={shown.answer}
                    auto={auto}
                    onFill={(suggestion) =>
                      setDraft((current) => {
                        const from = current ?? base
                        return fillEmpty(from, suggestion, kindOf(from.categories, categories))
                      })
                    }
                    onPick={(suggestion) =>
                      setDraft((current) => {
                        const from = current ?? base
                        return pickSuggestion(from, suggestion, kindOf(from.categories, categories))
                      })
                    }
                  >
                    {videoId && (
                      <button
                        type="button"
                        className={`${ds.btn} ${ds.btnSecondary}`}
                        onClick={() => setPicking(true)}
                        aria-label={`Choisir l’extrait : ${rangeLabel(shown)}`}
                      >
                        <Scissors size={18} aria-hidden="true" />
                        {rangeLabel(shown)}
                      </button>
                    )}
                  </AnswerSuggestions>
                </div>
              </div>

              {issue && (
                <p className={styles.youtubeErrorMessage}>
                  {issue.status === 'ok' ? (
                    <Flag size={18} aria-hidden="true" />
                  ) : (
                    <Unlink size={18} aria-hidden="true" />
                  )}
                  <span>
                    <b>{describeLinkIssue(issue).label}</b> {describeLinkIssue(issue).detail}
                  </span>
                  {/* Un lien mort ne redevient pas bon : il se change */}
                  {issue.status !== 'dead' && (
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnSecondary}`}
                      onClick={() => guard(() => void clearIssue())}
                    >
                      <Check size={18} aria-hidden="true" />
                      C’est bon
                    </button>
                  )}
                </p>
              )}

              <ExtractForm
                draft={shown}
                onChange={(patch) =>
                  patch.mediaUrl === undefined ? change(patch) : changeVideo(patch.mediaUrl)
                }
                mediaUrl={mediaUrl ?? ''}
                videoError={swapped && knownTitle?.title === null ? VIDEO_MISSING : null}
                categories={categories}
                bank={bank}
              />
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.delete}
                onClick={() => guard(() => void remove())}
              >
                <Trash2 size={18} aria-hidden="true" />
                Supprimer
              </button>
              <button
                type="button"
                className={`${ds.btn} ${onNext ? ds.btnSecondary : `${ds.btnPrimary} ${ds.btnLarge}`}`}
                onClick={() => void save()}
                disabled={saving}
              >
                Enregistrer
              </button>
              {onNext && (
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}
                  onClick={() => void save(onNext)}
                  disabled={saving}
                >
                  <ArrowRight size={20} aria-hidden="true" />
                  Enregistrer et suivant
                </button>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function errorText(error: unknown): string {
  if (!(error instanceof Error)) return 'Erreur inconnue.'
  return error.message.includes('Failed to fetch')
    ? 'Erreur de connexion au serveur. Vérifie ta connexion internet.'
    : error.message
}
