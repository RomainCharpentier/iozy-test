/**
 * Les données de la Bibliothèque et ce qu'on y change : les sons publics pour tous ; pour un
 * éditeur, la banque, les signalements, les propositions des joueurs et les vidéos à importer.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  draftError,
  draftOf,
  emptyDraft,
  fillEmpty,
  isSwapped,
  kindOf,
  questionOf,
  videoIdOf,
  watchUrlOf,
  withVideoYear,
  type ExtractDraft,
} from '@/components/editor/extractDraft'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useKept } from '@/hooks/useKept'
import { useStable } from '@/hooks/useStable'
import { setProposalCount } from '@/lib/bank/proposalCount'
import {
  rowOfImport,
  rowOfProposal,
  rowOfQuestion,
  rowOfSound,
  type ImportedVideo,
  type Row,
} from '@/lib/bank/rows'
import { loadCategories } from '@/services/categoryService'
import {
  clearLinkIssue,
  isConfidentProposal,
  loadLinkIssues,
  proposeAnswers,
  questionKey,
  restoreFromTrash,
  type LinkIssue,
} from '@/services/extractService'
import { libraryApi, type PendingProposal, type Sound } from '@/services/libraryService'
import { QuestionService } from '@/services/questionService'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo, type Question } from '@/types'
import { formatTimecode, normalizeStartTime } from '@/utils/timecode'
import {
  extractYouTubeStartTime,
  getPlaylistVideos,
  getYouTubeInfo,
  getYouTubeMetadata,
  isYouTubePlaylistUrl,
  looksStill,
} from '@/utils/youtube'

export const VIDEO_MISSING = 'Vidéo introuvable, ou interdite hors de YouTube.'
/** Les saisies que le serveur a refusées, par extrait : rouvrir la fiche les rend */
export const unsaved = new Map<string, ExtractDraft>()
/** Le temps d'annuler un refus avant qu'il parte */
const UNDO_MS = 5000

/** Une vidéo ouverte depuis une playlist reste une vidéo */
export const isPlaylist = (url: string) => !videoIdOf(url) && isYouTubePlaylistUrl(url)

export const sons = (n: number) => `${n.toLocaleString('fr-FR')} son${n > 1 ? 's' : ''}`

export function errorText(error: unknown): string {
  if (!(error instanceof Error)) return 'Erreur inconnue.'
  return error.message.includes('Failed to fetch')
    ? 'Erreur de connexion au serveur. Vérifie ta connexion internet.'
    : error.message
}

const nameOf = (row: Row) => row.title || row.videoTitle || 'Sans réponse'

/** « X » ajouté, ou « 3 sons ajoutés » */
const tell = (rows: Row[], one: string) =>
  rows.length > 1 ? `${sons(rows.length)} ${one}s` : `« ${nameOf(rows[0])} » ${one}`

/** Ce qui se lit tout de suite d'une proposition ; un thème supprimé entre-temps est à rechoisir */
const plainDraft = (proposal: PendingProposal, infos: CategoryInfo[]): ExtractDraft => ({
  ...emptyDraft(),
  categories: infos.some((info) => info.id === proposal.category) ? [proposal.category] : [],
  answer: proposal.answer,
  fields: proposal.artist ? { artist: proposal.artist } : {},
})

export function useLibrary() {
  const canEdit = useCanEdit() === true
  // undefined : en route ; null : le serveur ne répond pas
  const [sounds, setSounds] = useKept<Sound[] | null | undefined>('library', undefined)
  const [infos, setInfos] = useKept<CategoryInfo[]>('categories', DEFAULT_CATEGORIES)
  // La banque, réservée à qui peut l'éditer : sans elle, on écoute seulement
  const [bank, setBank] = useKept<Question[] | null>('bank', null)
  const [issues, setIssues] = useKept<Record<string, LinkIssue>>('link-issues', {})
  const [proposals, setProposals] = useKept<PendingProposal[]>('proposals', [])
  const [drafts, setDrafts] = useKept<Record<string, ExtractDraft>>('proposal-drafts', {})
  const [videos, setVideos] = useKept<ImportedVideo[]>('imports', [])
  /** Traités à l'écran, pas encore au serveur */
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  /** Change quand une fiche ouverte doit repartir de ce qui est enregistré */
  const [version, setVersion] = useState(0)

  // Lue par les enregistrements en file : toujours la dernière version écrite
  const bankRef = useRef(bank)
  const changeBank = (change: (all: Question[]) => Question[]) => {
    bankRef.current = change(bankRef.current ?? [])
    setBank(bankRef.current)
  }

  const load = () => {
    setSounds((known) => known ?? undefined)
    libraryApi.sounds().then(setSounds, () => setSounds((known) => known ?? null))
  }
  const loadThemes = () =>
    loadCategories().then((list) => {
      if (list.length > 0) setInfos(list)
    })
  const loadBank = async () => {
    const all = await QuestionService.getAllQuestions()
    bankRef.current = all
    setBank(all)
  }
  const loadProposals = async () => setProposals(await libraryApi.pending())

  useEffect(() => {
    load()
    void loadThemes()
  }, [])
  useEffect(() => {
    if (!canEdit) return
    void loadLinkIssues().then(setIssues)
    void loadProposals().catch(() => undefined)
    loadBank().catch((error) => {
      if (QuestionService.isUnauthorized(error)) return
      toast.error('Les extraits ne se chargent pas : rien n’est modifiable pour l’instant.')
    })
  }, [canEdit])

  const editable = canEdit && bank !== null
  const rows = useMemo(
    () =>
      editable
        ? bank.map((q) => rowOfQuestion(q, infos, issues[questionKey(q)]))
        : (sounds ?? []).map(rowOfSound),
    [editable, bank, sounds, infos, issues]
  )
  const proposed = useMemo(
    () =>
      canEdit
        ? proposals
            .map((p) => rowOfProposal(p, drafts[p.id] ?? plainDraft(p, infos), infos))
            .filter((row) => !gone.has(row.id))
        : [],
    [canEdit, proposals, drafts, infos, gone]
  )
  const imported = useMemo(
    () =>
      canEdit ? videos.map((v) => rowOfImport(v, infos)).filter((row) => !gone.has(row.id)) : [],
    [canEdit, videos, infos, gone]
  )
  useEffect(() => {
    if (canEdit) setProposalCount(proposed.length)
  }, [canEdit, proposed.length])

  // Recharger la page perdrait les vidéos pas encore ajoutées
  useEffect(() => {
    if (videos.length === 0) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [videos.length])

  const questionOfRow = (id: string) => bankRef.current?.find((q) => questionKey(q) === id)
  const proposalOf = (row: Row) => proposals.find((p) => `p:${p.id}` === row.id)
  const importOf = (row: Row) => videos.find((v) => `i:${v.videoId}` === row.id)

  /** La saisie d'une ligne : celle de la banque, ou celle en cours d'un son pas encore ajouté */
  const draftOfRow = (row: Row): ExtractDraft | null => {
    const proposal = proposalOf(row)
    if (proposal) return drafts[proposal.id] ?? plainDraft(proposal, infos)
    const question = questionOfRow(row.id)
    return importOf(row)?.draft ?? (question ? draftOf(question) : null)
  }
  const urlOfRow = (row: Row) => questionOfRow(row.id)?.mediaUrl ?? watchUrlOf(row.video)

  /** Retient la saisie d'un son pas encore ajouté */
  const keepDraft = (row: Row, draft: ExtractDraft) => {
    if (row.src === 'proposal') {
      const id = row.id.slice(2)
      setDrafts((all) => ({ ...all, [id]: draft }))
    } else {
      setVideos((all) =>
        // Ouverte et relue : ce n'est plus une réponse à confirmer
        all.map((v) => (`i:${v.videoId}` === row.id ? { ...v, draft, unsure: undefined } : v))
      )
    }
  }

  /* ---- La banque ---- */

  // Un enregistrement à la fois : chacun part de la version rendue par le précédent
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())
  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queueRef.current.then(task, task)
    queueRef.current = run.catch(() => undefined)
    return run
  }

  const write = (key: string, change: (current: Question) => Question) =>
    inTurn(async () => {
      const current = questionOfRow(key)
      if (!current) throw new Error('Cet extrait n’est plus dans la banque.')
      const next = change(current)
      const saved = await QuestionService.updateQuestion(key, next)
      changeBank((all) => all.map((q) => (questionKey(q) === key ? saved : q)))
      // Comme le serveur : une autre vidéo efface tout, une correction les drapeaux
      setIssues(({ [key]: issue, ...others }) =>
        !issue || issue.status === 'ok' || current.mediaUrl !== saved.mediaUrl
          ? others
          : { ...others, [key]: { ...issue, flags: 0 } }
      )
      return saved
    })

  const explain = (error: unknown, key?: string) => {
    // Modifié ailleurs depuis l'ouverture : on ne l'écrase pas (A-09)
    if (!QuestionService.isConflict(error)) return toast.error(errorText(error))
    toast.error('Cet extrait a été modifié ailleurs entre-temps.', {
      description: 'Rien n’a été écrasé.',
      duration: 20000,
      action: {
        label: 'Recharger',
        onClick: () =>
          void loadBank().then(
            () => {
              if (key) unsaved.delete(key)
              setVersion((n) => n + 1)
            },
            (reason) => toast.error(errorText(reason))
          ),
      },
    })
  }

  /** Remet ces extraits comme ils étaient */
  const putBack = async (before: Question[]) => {
    try {
      for (const old of before) {
        unsaved.delete(questionKey(old))
        await write(questionKey(old), ({ updatedAt }) => ({ ...old, updatedAt }))
      }
    } catch (error) {
      explain(error)
    }
    setVersion((n) => n + 1)
  }

  /** Enregistre une fiche ; lève si rien n'a été écrit */
  const save = async (key: string, draft: ExtractDraft): Promise<Question> => {
    const before = questionOfRow(key)
    try {
      if (before && isSwapped(draft, before)) {
        const id = videoIdOf(draft.mediaUrl)
        if (!id) throw new Error('Lien YouTube invalide.')
        if (!(await getYouTubeMetadata(watchUrlOf(id)))) throw new Error(VIDEO_MISSING)
      }
      const saved = await write(key, (current) => questionOf(draft, infos, current))
      toast.success(`« ${saved.answer} » enregistré`, {
        id: `saved-${key}`,
        action: before && { label: 'Annuler', onClick: () => void putBack([before]) },
      })
      return saved
    } catch (error) {
      explain(error, key)
      throw error
    }
  }

  /** Change plusieurs lignes d'un coup : un thème, un style */
  // shortcut: un appel par extrait, faute de route groupée ; à ajouter si l'on en range des centaines
  const changeMany = async (
    list: Row[],
    patch: (draft: ExtractDraft) => Partial<ExtractDraft>,
    done: string
  ) => {
    const before: Question[] = []
    const fresh = list.filter((row) => row.src)
    for (const row of fresh) {
      const draft = draftOfRow(row)
      if (draft) keepDraft(row, { ...draft, ...patch(draft) })
    }
    try {
      for (const row of list.filter((row) => !row.src)) {
        const old = questionOfRow(row.id)
        if (!old) continue
        await write(row.id, (current) => {
          const draft = draftOf(current)
          return questionOf({ ...draft, ...patch(draft) }, infos, current)
        })
        before.push(old)
      }
    } catch (error) {
      explain(error)
    }
    setVersion((n) => n + 1)
    const count = before.length + fresh.length
    if (count === 0) return
    toast.success(`${count > 1 ? sons(count) : `« ${nameOf(list[0])} »`} ${done}`, {
      action:
        before.length > 0 ? { label: 'Annuler', onClick: () => void putBack(before) } : undefined,
    })
  }

  /** À la corbeille (30 jours), sans « Êtes-vous sûr ? » : « Annuler » les remet (A-09) */
  const remove = async (list: Row[]) => {
    const removed: Row[] = []
    setGone((all) => new Set([...all, ...list.map((row) => row.id)]))
    try {
      for (const row of list) {
        await inTurn(() => QuestionService.deleteQuestion(row.id))
        removed.push(row)
      }
    } catch (error) {
      toast.error(errorText(error))
    }
    const ids = new Set(removed.map((row) => row.id))
    changeBank((all) => all.filter((q) => !ids.has(questionKey(q))))
    setGone((all) => without(all, list))
    if (removed.length === 0) return
    toast(
      `${removed.length > 1 ? sons(removed.length) : `« ${nameOf(removed[0])} »`} à la corbeille`,
      {
        action: {
          label: 'Annuler',
          onClick: async () => {
            try {
              for (const row of removed) {
                const back = await inTurn(() => restoreFromTrash(row.id))
                changeBank((all) => [...all, back])
              }
            } catch {
              toast.error('Impossible de le remettre : il a peut-être déjà été restauré.')
            }
          },
        },
      }
    )
  }

  /** « C'est bon » : l'extrait reste tel quel, plus rien à revoir */
  const clearIssue = async (row: Row) => {
    try {
      await clearLinkIssue(row.id)
      setIssues(({ [row.id]: _seen, ...others }) => others)
      toast.success(`« ${nameOf(row)} » est bon`)
    } catch (error) {
      toast.error(errorText(error))
    }
  }

  /* ---- Propositions et import ---- */

  /** Ajoute ces sons à la banque ; ceux qui échouent reviennent dans leur liste */
  const accept = async (list: Row[], given: Record<string, ExtractDraft> = {}) => {
    setGone((all) => new Set([...all, ...list.map((row) => row.id)]))
    const added: Row[] = []
    for (const row of list) {
      try {
        const first = given[row.id] ?? draftOfRow(row)
        if (!first) continue
        const url = importOf(row)?.url ?? watchUrlOf(row.video)
        // Jamais ouverte : ce que YouTube dit de sa vidéo se lit maintenant
        const [video, info] =
          first.loudness === undefined
            ? await Promise.all([getYouTubeMetadata(url), getYouTubeInfo(url)])
            : [true as const, {}]
        if (!video) throw new Error(VIDEO_MISSING)
        const draft: ExtractDraft = {
          ...info,
          ...first,
          still: first.still || (video !== true && looksStill(video.title)),
        }
        const wrong = draftError(draft)
        if (wrong) throw new Error(wrong)
        const proposal = proposalOf(row)
        if (proposal) {
          // L'année du clip ne se propose que dans la fiche, où on la voit : souvent, c'est une autre
          const base = { type: 'video' as const, mediaUrl: proposal.mediaUrl }
          await libraryApi.accept(proposal.id, questionOf(draft, infos, base))
          setProposals((all) => all.filter((p) => p.id !== proposal.id))
        } else {
          const ready = first.videoYear
            ? draft
            : withVideoYear(draft, kindOf(draft.categories, infos))
          const question = await QuestionService.addQuestion(
            questionOf(ready, infos, { type: 'video', mediaUrl: url })
          )
          changeBank((all) => [...all, question])
          setVideos((all) => all.filter((v) => `i:${v.videoId}` !== row.id))
        }
        added.push(row)
      } catch (error) {
        toast.error(`« ${nameOf(row)} » n’est pas ajouté. ${errorText(error)}`)
      }
    }
    if (added.some((row) => row.src === 'proposal')) await loadBank().catch(() => undefined)
    // Traitée ailleurs, ou refusée par le serveur : la liste dit ce qu'il en reste
    if (added.length < list.length && list[0].src === 'proposal') {
      await loadProposals().catch(() => undefined)
    }
    setGone((all) => without(all, list))
    if (added.length > 0) toast.success(tell(added, 'ajouté'))
  }

  /** Refuse des propositions, ou retire des vidéos de l'import */
  const refuse = (list: Row[]) => {
    const ids = new Set(list.map((row) => row.id))
    if (list[0].src === 'import') {
      const before = videos
      setVideos((all) => all.filter((v) => !ids.has(`i:${v.videoId}`)))
      toast(tell(list, 'retiré'), {
        action: {
          label: 'Annuler',
          onClick: () =>
            setVideos((all) => before.filter((v) => ids.has(`i:${v.videoId}`) || all.includes(v))),
        },
      })
      return
    }
    setGone((all) => new Set([...all, ...ids]))
    // Rien ne part avant la fin du délai : « Annuler » n'a rien à défaire au serveur
    const timer = window.setTimeout(async () => {
      try {
        for (const row of list) await libraryApi.refuse(row.id.slice(2))
      } catch (error) {
        toast.error(errorText(error))
      }
      await loadProposals().catch(() => undefined)
      setGone((all) => without(all, list))
    }, UNDO_MS)
    toast(tell(list, 'refusé'), {
      duration: UNDO_MS,
      action: {
        label: 'Annuler',
        onClick: () => {
          window.clearTimeout(timer)
          setGone((all) => without(all, list))
        },
      },
    })
  }

  const [suggesting, setSuggesting] = useState(false)
  /** Une réponse pour chaque vidéo qui n'en a pas (A-10) ; celles de l'IA restent à confirmer (Q-07) */
  const suggestAll = async (list: ImportedVideo[]) => {
    const empty = list.filter((v) => !v.draft.answer.trim())
    if (empty.length === 0) return
    setSuggesting(true)
    try {
      // Un appel par thème : il choisit le référentiel
      const byTheme = new Map<string, ImportedVideo[]>()
      for (const video of empty) {
        const theme = video.draft.categories.join('|')
        byTheme.set(theme, [...(byTheme.get(theme) ?? []), video])
      }
      let found = 0
      for (const [theme, group] of byTheme) {
        const answers = await proposeAnswers(
          group.map((v) => v.title),
          theme ? theme.split('|') : []
        )
        const byId = new Map(group.map((v, i) => [v.videoId, answers[i]]))
        found += answers.filter(Boolean).length
        setVideos((all) =>
          all.map((video) => {
            const answer = byId.get(video.videoId)
            // Rempli à la main entre-temps : on n'y touche pas
            if (!answer || video.draft.answer.trim()) return video
            const categories =
              video.draft.categories.length > 0 || !answer.category
                ? video.draft.categories
                : [answer.category]
            return {
              ...video,
              unsure: !isConfidentProposal(answer) || undefined,
              draft: fillEmpty({ ...video.draft, categories }, answer, kindOf(categories, infos)),
            }
          })
        )
      }
      setVersion((n) => n + 1)
      if (found === 0) toast('Aucune réponse à proposer.')
    } finally {
      setSuggesting(false)
    }
  }

  const [loading, setLoading] = useState(false)
  /** Charge une vidéo ou une playlist dans la liste d'import ; rend ses nouvelles lignes */
  const loadVideos = async (url: string, theme: Category | null): Promise<string[]> => {
    setLoading(true)
    try {
      const found = isPlaylist(url)
        ? await getPlaylistVideos(url)
        : await getYouTubeMetadata(url).then((video) =>
            video ? [{ ...video, videoUrl: url }] : []
          )
      if (found.length === 0) {
        toast.error('Vidéo ou playlist introuvable. Vérifie qu’elle est publique.')
        return []
      }
      const known = new Set([
        ...rows.map((row) => row.video),
        ...videos.map((video) => video.videoId),
      ])
      const fresh = found
        .filter((video, i) => found.findIndex((v) => v.videoId === video.videoId) === i)
        .filter((video) => !known.has(video.videoId))
        .map(
          (video): ImportedVideo => ({
            videoId: video.videoId,
            url: video.videoUrl,
            title: video.title,
            draft: {
              // Début : le `t=` de l'adresse
              ...emptyDraft(
                formatTimecode(normalizeStartTime(extractYouTubeStartTime(video.videoUrl) ?? 0)),
                looksStill(video.title)
              ),
              categories: theme ? [theme] : [],
            },
          })
        )
      if (fresh.length === 0) {
        toast('Déjà dans la banque.')
        return []
      }
      setVideos((all) => [...all, ...fresh])
      if (fresh.length < found.length) {
        toast(`${sons(found.length - fresh.length)} déjà dans la banque`)
      }
      // Une vidéo seule s'ouvre dans sa fiche, qui cherche elle-même
      if (theme && fresh.length > 1) void suggestAll(fresh)
      return fresh.map((video) => `i:${video.videoId}`)
    } catch (error) {
      toast.error(errorText(error))
      return []
    } finally {
      setLoading(false)
    }
  }

  const themeImports = (list: Row[], theme: Category) => {
    const ids = new Set(list.map((row) => row.id))
    const chosen = videos
      .filter((v) => ids.has(`i:${v.videoId}`))
      .map((v) => ({ ...v, draft: { ...v.draft, categories: [theme] } }))
    if (chosen.length > 0) void suggestAll(chosen)
  }

  return {
    canEdit,
    editable,
    status: sounds === undefined ? 'loading' : sounds === null && !editable ? 'down' : 'ready',
    load,
    infos,
    bank,
    rows: useMemo(() => rows.filter((row) => !gone.has(row.id)), [rows, gone]),
    proposed,
    imported,
    version,
    questionOfRow,
    draftOfRow,
    urlOfRow,
    keepDraft,
    save: useStable(save),
    changeMany,
    themeImports,
    remove,
    clearIssue,
    accept,
    refuse,
    suggesting,
    suggestAll: () => void suggestAll(videos),
    loading,
    loadVideos,
    /** Un thème créé, renommé ou supprimé */
    themesChanged: () => {
      void loadThemes()
      void loadBank().catch(() => undefined)
    },
  } as const
}

export type Library = ReturnType<typeof useLibrary>

function without(all: ReadonlySet<string>, list: Row[]): ReadonlySet<string> {
  const ids = new Set(list.map((row) => row.id))
  return new Set([...all].filter((id) => !ids.has(id)))
}
