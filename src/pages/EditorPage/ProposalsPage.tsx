import styles from '@/pages/EditorPage/ProposalsPage.module.scss'
import browse from '@/styles/shared/Browse.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, CloudOff, Inbox, Pencil, Scissors, X } from 'lucide-react'
import { ApiError } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ExtractForm from '@/components/editor/ExtractForm'
import ExtractPreview from '@/components/editor/ExtractPreview'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import {
  draftError,
  emptyDraft,
  kindOf,
  questionOf,
  rangeLabel,
  subtitleOf,
  videoIdOf,
  withVideoYear,
  type ExtractDraft,
} from '@/components/editor/extractDraft'
import EditorReserved from '@/pages/EditorPage/EditorReserved'
import EditorTabs from '@/pages/EditorPage/EditorTabs'
import { useCanEdit } from '@/hooks/useCanEdit'
import { setProposalCount } from '@/lib/bank/proposalCount'
import { loadCategories } from '@/services/categoryService'
import { libraryApi, oneOf, type PendingProposal } from '@/services/libraryService'
import { QuestionService } from '@/services/questionService'
import { DEFAULT_CATEGORIES, type CategoryInfo, type Question } from '@/types'
import { getYouTubeInfo, getYouTubeMetadata, looksStill } from '@/utils/youtube'

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Le serveur ne répond pas.'

/** Ce qui se lit tout de suite d'une proposition ; un thème supprimé entre-temps est à rechoisir */
const plainDraft = (proposal: PendingProposal, infos: CategoryInfo[]): ExtractDraft => ({
  ...emptyDraft(),
  categories: infos.some((info) => info.id === proposal.category) ? [proposal.category] : [],
  answer: proposal.answer,
  fields: proposal.artist ? { artist: proposal.artist } : {},
})

/** La fiche d'une proposition, avec ce que YouTube dit de sa vidéo ; null si elle n'existe plus */
async function draftOfProposal(
  proposal: PendingProposal,
  infos: CategoryInfo[]
): Promise<ExtractDraft | null> {
  const [video, info] = await Promise.all([
    getYouTubeMetadata(proposal.mediaUrl),
    getYouTubeInfo(proposal.mediaUrl),
  ])
  if (!video) return null
  return { ...plainDraft(proposal, infos), ...info, still: looksStill(video.title) }
}

/** `/editeur/propositions` : les sons proposés par les joueurs, à ajouter à la banque ou à refuser. */
export default function ProposalsPage() {
  const canEdit = useCanEdit()
  const navigate = useNavigate()
  // undefined : en route ; null : le serveur ne répond pas
  const [list, setList] = useState<PendingProposal[] | null | undefined>(undefined)
  const [infos, setInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  const [busy, setBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ proposal: PendingProposal; draft: ExtractDraft } | null>(
    null
  )

  const show = (next: PendingProposal[]) => {
    setList(next)
    setProposalCount(next.length)
  }
  // Les thèmes avec la liste : sans eux, « Ajouter » croirait celui d'une proposition supprimé
  const load = () =>
    Promise.all([loadCategories(), libraryApi.pending()]).then(
      ([themes, next]) => {
        if (themes.length > 0) setInfos(themes)
        show(next)
      },
      () => setList(null)
    )

  useEffect(() => {
    document.title = 'Propositions · IozyTest'
  }, [])
  useEffect(() => {
    if (canEdit) void load()
  }, [canEdit])

  /** Une action sur une proposition ; déjà traitée ailleurs, la liste se relit */
  const handle = async (proposal: PendingProposal, action: () => Promise<string | null>) => {
    setBusy(proposal.id)
    try {
      const done = await action()
      if (done === null) return
      toast.success(done)
      show((list ?? []).filter((p) => p.id !== proposal.id))
      setEditing(null)
    } catch (error) {
      toast.error(messageOf(error))
      if (error instanceof ApiError && error.status === 409) void load()
    } finally {
      setBusy(null)
    }
  }

  const add = (proposal: PendingProposal, ready?: ExtractDraft) =>
    handle(proposal, async () => {
      const draft = ready ?? (await draftOfProposal(proposal, infos))
      const wrong = draft ? draftError(draft) : 'Vidéo introuvable, ou interdite hors de YouTube.'
      if (!draft || wrong) {
        toast.error(wrong)
        return null
      }
      const base = { type: 'video' as const, mediaUrl: proposal.mediaUrl }
      await libraryApi.accept(proposal.id, questionOf(draft, infos, base))
      return `« ${draft.answer.trim()} » est dans la banque.`
    })

  const refuse = (proposal: PendingProposal) =>
    handle(proposal, async () => {
      await libraryApi.refuse(proposal.id)
      return `« ${proposal.answer} » est refusé.`
    })

  const edit = async (proposal: PendingProposal) => {
    setBusy(proposal.id)
    const draft = (await draftOfProposal(proposal, infos)) ?? plainDraft(proposal, infos)
    setBusy(null)
    // L'année du clip se propose ici seulement, où l'éditeur la voit : souvent, ce n'est pas la bonne
    setEditing({ proposal, draft: withVideoYear(draft, kindOf(draft.categories, infos)) })
  }

  if (canEdit === false) return <EditorReserved />

  if (editing) {
    return (
      <EditProposal
        {...editing}
        infos={infos}
        busy={busy !== null}
        onSave={(draft) => void add(editing.proposal, draft)}
        onCancel={() => setEditing(null)}
      />
    )
  }

  return (
    <div className={browse.screen}>
      <header className={browse.head}>
        <h1 className={browse.title}>Éditeur</h1>
        <EditorTabs current="/editeur/propositions" onGo={navigate} />
      </header>
      {list === undefined ? (
        <p role="status">Chargement des propositions…</p>
      ) : list === null ? (
        <EmptyState
          icon={CloudOff}
          title="Les propositions ne répondent pas"
          action={
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => void load()}
            >
              Réessayer
            </button>
          }
        />
      ) : list.length === 0 ? (
        <EmptyState icon={Inbox} title="Aucune proposition" />
      ) : (
        <ul className={styles.list}>
          {list.map((proposal) => (
            <li key={proposal.id} className={styles.row} data-testid="pending-proposal">
              <ExtractPreview
                videoId={videoIdOf(proposal.mediaUrl)}
                draft={plainDraft(proposal, infos)}
              />
              <div className={styles.what}>
                <b>{proposal.answer}</b>
                <small>
                  {[proposal.artist, oneOf(proposal.category, infos)].filter(Boolean).join(' · ')}
                </small>
                {proposal.author && (
                  <span className={styles.author}>
                    <PlayerAvatar look={proposal.author.look} className={styles.face} />
                    {proposal.author.pseudo}
                  </span>
                )}
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  disabled={busy !== null}
                  onClick={() => void refuse(proposal)}
                  aria-label={`Refuser « ${proposal.answer} »`}
                >
                  <X size={18} aria-hidden="true" />
                  Refuser
                </button>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  disabled={busy !== null}
                  onClick={() => void edit(proposal)}
                  aria-label={`Modifier « ${proposal.answer} »`}
                >
                  <Pencil size={17} aria-hidden="true" />
                  Modifier
                </button>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary} ${editor.white}`}
                  disabled={busy !== null}
                  onClick={() => void add(proposal)}
                  aria-label={`Ajouter « ${proposal.answer} »`}
                >
                  <Check size={18} strokeWidth={3} aria-hidden="true" />
                  Ajouter
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** La fiche d'un extrait, préremplie par la proposition ; l'enregistrer l'ajoute à la banque */
function EditProposal({
  proposal,
  draft: first,
  infos,
  busy,
  onSave,
  onCancel,
}: {
  proposal: PendingProposal
  draft: ExtractDraft
  infos: CategoryInfo[]
  busy: boolean
  onSave: (draft: ExtractDraft) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(first)
  const [picking, setPicking] = useState(false)
  const [bank, setBank] = useState<Question[]>([])
  const videoId = videoIdOf(proposal.mediaUrl)
  const change = (patch: Partial<ExtractDraft>) => setDraft((d) => ({ ...d, ...patch }))

  useEffect(() => {
    // Les valeurs et les styles déjà connus : une aide, la fiche marche sans
    QuestionService.getAllQuestions().then(setBank, () => undefined)
  }, [])

  if (picking && videoId) {
    return (
      <ExtractRangePicker
        videoId={videoId}
        title={draft.answer}
        subtitle={subtitleOf(draft)}
        range={draft}
        onCancel={() => setPicking(false)}
        onKeep={(range) => {
          change(range)
          setPicking(false)
        }}
      />
    )
  }
  return (
    <div className={browse.screen}>
      <header className={browse.head}>
        <h1 className={browse.title}>{draft.answer || 'Sans réponse'}</h1>
        <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={onCancel}>
          Annuler
        </button>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary}`}
          disabled={busy}
          onClick={() => onSave(draft)}
        >
          <Check size={18} strokeWidth={3} aria-hidden="true" />
          Ajouter
        </button>
      </header>
      <div className={styles.edit}>
        <div className={styles.side}>
          <ExtractPreview
            key={`${draft.startText} ${draft.endText}`}
            videoId={videoId}
            draft={draft}
          />
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => setPicking(true)}
            aria-label={`Choisir l’extrait : ${rangeLabel(draft)}`}
          >
            <Scissors size={18} aria-hidden="true" />
            {rangeLabel(draft)}
          </button>
        </div>
        <section className={browse.panel}>
          <ExtractForm
            draft={draft}
            onChange={change}
            mediaUrl={proposal.mediaUrl}
            categories={infos}
            bank={bank}
          />
        </section>
      </div>
    </div>
  )
}
