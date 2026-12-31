import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import styles from '@/pages/EditorPage/VideoImportPage.module.scss'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Check,
  CircleHelp,
  Download,
  ExternalLink,
  Link as LinkIcon,
  ListVideo,
  Loader2,
  Maximize2,
  Plus,
  Scissors,
  Search,
  Trash2,
  WandSparkles,
} from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import AnswerSuggestions from '@/components/editor/AnswerSuggestions'
import ExtractForm, { ThemeChips } from '@/components/editor/ExtractForm'
import ExtractPreview from '@/components/editor/ExtractPreview'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import { useHasAi } from '@/components/editor/useHasAi'
import { useUnsavedGuard } from '@/components/editor/useUnsavedGuard'
import {
  draftError,
  emptyDraft,
  fillEmpty,
  kindOf,
  pickSuggestion,
  questionOf,
  rangeLabel,
  withVideoYear,
  type ExtractDraft,
} from '@/components/editor/extractDraft'
import {
  extractYouTubeStartTime,
  getPlaylistVideos,
  getYouTubeInfo,
  getYouTubeMetadata,
  isYouTubePlaylistUrl,
  isYouTubeUrl,
  looksStill,
} from '@/utils/youtube'
import { formatTimecode, normalizeStartTime } from '@/utils/timecode'
import type { Category, CategoryInfo, Question } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { QuestionService } from '@/services/questionService'
import { isConfidentProposal, proposeAnswers } from '@/services/extractService'
import type { AnswerSuggestion } from '@/services/suggestionService'

interface ImportVideo {
  videoId: string
  videoUrl: string
  title: string
  thumbnailUrl: string
  /** Sans ses thèmes : ils valent pour toute la liste */
  draft: ExtractDraft
  selected: boolean
  /** Réponse proposée par l'aide en lot (A-10) : d'où elle vient, et si elle est sûre */
  proposal?: { source: string; sure: boolean }
}

type ConfirmType = 'replace' | 'remove' | 'import' | 'clear'

/** Les fenêtres de confirmation : l'action dans le titre et dans le bouton (UX-14) */
const CONFIRM_COPY: Record<ConfirmType, { title: string; action: string }> = {
  replace: { title: 'Remplacer les vidéos chargées ?', action: 'Remplacer' },
  remove: { title: 'Retirer cette vidéo ?', action: 'Retirer' },
  clear: { title: 'Effacer la liste ?', action: 'Effacer' },
  import: { title: 'Ajouter sans ces vidéos ?', action: 'Ajouter' },
}

const newVideo = (
  video: Pick<ImportVideo, 'videoId' | 'videoUrl' | 'title' | 'thumbnailUrl'>
): ImportVideo => ({
  ...video,
  selected: true,
  // Réponse vide : l'aide la remplit dès qu'un thème est choisi. Début : le `t=` de l'adresse.
  draft: emptyDraft(
    formatTimecode(normalizeStartTime(extractYouTubeStartTime(video.videoUrl) ?? 0)),
    looksStill(video.title)
  ),
})

/** Pour quelle liste et quels thèmes les réponses ont été cherchées */
const proposalKey = (videos: ImportVideo[], themes: Category[]) =>
  `${videos[0]?.videoId}:${themes.join(',')}`

/** Le thème qui revient le plus dans les propositions de l'IA */
function mainTheme(proposals: (AnswerSuggestion | null)[]): string | undefined {
  const counts = new Map<string, number>()
  for (const id of proposals.map((p) => p?.category)) {
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/** Ce que dit la ligne d'une vidéo */
function stateOf(video: ImportVideo) {
  if (!video.draft.answer.trim()) return { label: 'À compléter', ok: false }
  if (video.proposal && !video.proposal.sure) return { label: 'À confirmer', ok: false }
  return { label: 'Sûr', ok: true }
}

export default function VideoImportPage() {
  const navigate = useNavigate()
  // On revient d'où l'on vient : la Bibliothèque ou la liste des extraits
  const from = (useLocation().state as { from?: string } | null)?.from
  const back =
    from === '/bibliotheque'
      ? { to: from, label: 'Revenir à la bibliothèque' }
      : { to: '/editeur', label: 'Revenir aux extraits' }
  const hasAi = useHasAi()
  const [videoUrl, setVideoUrl] = useState('')
  // Lien vide ou qui n'est pas YouTube : dit sous le champ, pas dans un toast (UX-24)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [videos, setVideos] = useState<ImportVideo[]>([])
  const [isPlaylist, setIsPlaylist] = useState(false)
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [themes, setThemes] = useState<Category[]>([])
  // La banque : ses artistes, ses styles, proposés dans les champs
  const [bank, setBank] = useState<Question[]>([])
  const [isProposing, setIsProposing] = useState(false)
  const [proposedFor, setProposedFor] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null)
  const [confirm, setConfirm] = useState<{
    type: ConfirmType
    message: string
    action: () => void
  } | null>(null)

  const { guard, dialog } = useUnsavedGuard(videos.length > 0 && progress === null)

  useEffect(() => {
    void loadCategories().then(setCategories)
    // Les valeurs connues ne sont qu'une aide : le formulaire marche sans
    QuestionService.getAllQuestions().then(
      (all) => Array.isArray(all) && setBank(all),
      () => {}
    )
  }, [])

  const current = videos.find((v) => v.videoId === currentId) ?? videos[0]
  const kind = kindOf(themes, categories)

  // Le thème proposé par l'IA, coché s'il n'y en a pas encore ; rend ceux qui valent
  const themesRef = useRef(themes)
  themesRef.current = themes
  const adoptTheme = useCallback((id: string | undefined): Category[] => {
    if (themesRef.current.length > 0 || !id) return themesRef.current
    themesRef.current = [id]
    setThemes([id])
    return [id]
  }, [])

  const updateVideo = (videoId: string, change: (video: ImportVideo) => ImportVideo) =>
    setVideos((all) => all.map((v) => (v.videoId === videoId ? change(v) : v)))

  const updateDraft = (videoId: string, patch: Partial<ExtractDraft>) =>
    updateVideo(videoId, (v) => ({
      ...v,
      draft: { ...v.draft, ...patch },
      // Une réponse tapée n'est plus une proposition
      proposal: patch.answer === undefined ? v.proposal : undefined,
    }))

  // Durée et volume de la vidéo ouverte ; ceux des autres d'une playlist sont lus à l'ajout
  const currentUrl = current?.videoUrl
  useEffect(() => {
    if (!current || current.draft.loudness !== undefined) return
    void getYouTubeInfo(current.videoUrl).then((info) =>
      updateVideo(current.videoId, (v) => ({
        ...v,
        draft: v.draft.videoYear
          ? { ...info, ...v.draft }
          : withVideoYear({ ...info, ...v.draft }, kindRef.current),
      }))
    )
  }, [currentUrl])

  // L'année du clip suit le genre choisi ; ici et à la lecture seulement, pour pouvoir l'effacer
  const kindRef = useRef(kind)
  kindRef.current = kind
  useEffect(() => {
    setVideos((all) => all.map((v) => ({ ...v, draft: withVideoYear(v.draft, kind) })))
  }, [kind])

  const loadVideos = useCallback(async (url: string) => {
    setLoading(true)
    try {
      const playlist = isYouTubePlaylistUrl(url)
      if (playlist) {
        const found = await getPlaylistVideos(url)
        if (found.length === 0) {
          toast.error(
            'Cette playlist ne contient aucune vidéo ou est inaccessible. Vérifie qu’elle est publique.'
          )
          return
        }
        setVideos(found.map(newVideo))
        toast.success(`${found.length} vidéo(s) chargée(s)`)
      } else {
        const metadata = await getYouTubeMetadata(url)
        if (!metadata) {
          toast.error(
            'Impossible de récupérer les informations de la vidéo. Vérifie que le lien est correct et que la vidéo est accessible.'
          )
          return
        }
        setVideos([newVideo({ ...metadata, videoUrl: url })])
      }
      // Autres vidéos, autre thème : l'IA le propose
      setThemes([])
      // Le mode vient de ce qui a été chargé, pas du champ : il est vidé juste après
      setIsPlaylist(playlist)
      setProposedFor(null)
      setCurrentId(null)
      setVideoUrl('')
    } catch (error) {
      console.error('Error loading video:', error)
      toast.error(error instanceof Error ? error.message : 'Erreur lors du chargement')
    } finally {
      setLoading(false)
    }
  }, [])

  const requestLoad = useCallback(
    (url: string) => {
      if (videos.length === 0) {
        void loadVideos(url)
        return
      }
      setConfirm({
        type: 'replace',
        message: 'Les vidéos chargées et leurs réponses partent de la liste.',
        action: () => void loadVideos(url),
      })
    },
    [videos.length, loadVideos]
  )

  // Une adresse YouTube collée se charge toute seule
  useEffect(() => {
    const url = videoUrl.trim()
    if (!url || loading || !isYouTubeUrl(url)) return
    const timer = setTimeout(() => requestLoad(url), 800)
    return () => clearTimeout(timer)
  }, [videoUrl, requestLoad, loading])

  const handleLoad = () => {
    const url = videoUrl.trim()
    if (!url) {
      setUrlError('Colle le lien d’une vidéo ou d’une playlist YouTube.')
    } else if (!isYouTubeUrl(url)) {
      setUrlError(
        'Ce lien n’est pas une adresse YouTube. Exemple : https://www.youtube.com/watch?v=dQw4w9WgXcQ'
      )
    } else {
      requestLoad(url)
    }
  }

  // Toute la playlist d'un coup (A-10) : seuls les champs vides sont remplis, jamais une saisie ;
  // les références publiques sont « sûres », l'IA « à confirmer » (Q-07)
  const proposeAll = useCallback(async () => {
    // Chaque vidéo envoyée se paie (IA) : celles qui ont leur réponse n'y retournent pas
    const empty = videos.filter((v) => !v.draft.answer.trim())
    if (empty.length === 0) return
    setIsProposing(true)
    try {
      const proposals = await proposeAnswers(
        empty.map((v) => v.title),
        themes
      )
      const chosen = adoptTheme(mainTheme(proposals))
      // Le thème vient d'elles : les vidéos restées vides ne repartent pas pour lui
      if (themes.length === 0) setProposedFor(proposalKey(videos, chosen))
      const byId = new Map(empty.map((v, i) => [v.videoId, proposals[i]]))
      setVideos((all) =>
        all.map((video) => {
          const proposal = byId.get(video.videoId)
          if (!proposal) return video
          const draft = fillEmpty(
            { ...video.draft, categories: chosen },
            proposal,
            kindOf(chosen, categories)
          )
          return video.draft.answer.trim()
            ? { ...video, draft }
            : {
                ...video,
                draft,
                proposal: { source: proposal.source, sure: isConfidentProposal(proposal) },
              }
        })
      )
      if (!proposals.some(Boolean)) toast('Aucune réponse à proposer.')
    } finally {
      setIsProposing(false)
    }
  }, [videos, themes, categories, adoptTheme])

  useEffect(() => {
    if (!isPlaylist || isProposing || videos.length === 0 || themes.length === 0) return
    const key = proposalKey(videos, themes)
    if (proposedFor === key) return
    setProposedFor(key)
    void proposeAll()
  }, [isPlaylist, isProposing, videos, themes, proposedFor, proposeAll])

  const toImport = videos.filter((v) => v.selected && v.draft.answer.trim())
  const unanswered = videos.filter((v) => v.selected && !v.draft.answer.trim()).length
  const selectedCount = toImport.length + unanswered

  const performImport = async () => {
    setProgress({ current: 0, total: toImport.length })
    const imported = new Set<string>()
    for (const [i, video] of toImport.entries()) {
      setProgress({ current: i + 1, total: toImport.length })
      try {
        const info = video.draft.loudness === undefined ? await getYouTubeInfo(video.videoUrl) : {}
        // Le serveur donne l'identifiant (A-09) : deux plages d'une vidéo sont deux extraits
        const draft = { ...info, ...video.draft, categories: themes }
        await QuestionService.addQuestion(
          // Déjà ouverte : son année a été proposée, et peut-être effacée
          questionOf(video.draft.videoYear ? draft : withVideoYear(draft, kind), categories, {
            type: 'video',
            mediaUrl: video.videoUrl,
          })
        )
        imported.add(video.videoId)
      } catch (error) {
        console.error(`Error importing video ${video.title}:`, error)
        // 409 à l'ajout : la vidéo est déjà dans la banque (le serveur dit laquelle)
        toast.error(
          QuestionService.isConflict(error) && error instanceof Error
            ? `« ${video.title} » n'est pas ajoutée. ${error.message}`
            : `« ${video.title} » n'a pas pu être ajoutée.`
        )
      }
    }
    if (imported.size > 0) toast.success(`${imported.size} extrait(s) ajouté(s)`)
    if (imported.size === toImport.length) {
      navigate(back.to)
      return
    }
    // Un échec garde la page : la saisie de ce qui n'est pas passé resterait perdue
    setVideos((all) => all.filter((v) => !imported.has(v.videoId)))
    setProgress(null)
  }

  const handleImport = () => {
    for (const video of toImport) {
      const error = draftError({ ...video.draft, categories: themes })
      if (error) {
        setCurrentId(video.videoId)
        toast.error(`« ${video.title} » : ${error}`)
        return
      }
    }
    if (unanswered === 0) {
      void performImport()
      return
    }
    setConfirm({
      type: 'import',
      message: `${unanswered} vidéo(s) sans réponse ne seront pas ajoutées.`,
      action: () => void performImport(),
    })
  }

  const removeVideo = (video: ImportVideo) =>
    setConfirm({
      type: 'remove',
      message: `« ${video.title} » et sa réponse partent de la liste. Rien n’est encore ajouté.`,
      action: () => setVideos((all) => all.filter((v) => v.videoId !== video.videoId)),
    })

  const clear = () =>
    setConfirm({
      type: 'clear',
      message: 'Les vidéos chargées et leurs réponses partent. Rien n’est encore ajouté.',
      action: () => {
        setVideos([])
        setThemes([])
      },
    })

  const BatchIcon = isProposing ? Loader2 : hasAi ? WandSparkles : Search
  const currentDraft = current && { ...current.draft, categories: themes }

  return (
    <>
      {dialog}
      {confirm && (
        <ConfirmDialog
          isOpen
          title={CONFIRM_COPY[confirm.type].title}
          message={confirm.message}
          confirmText={CONFIRM_COPY[confirm.type].action}
          cancelText="Garder"
          variant={confirm.type === 'import' ? 'info' : 'danger'}
          onConfirm={() => {
            setConfirm(null)
            confirm.action()
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      {picking && current && (
        <ExtractRangePicker
          videoId={current.videoId}
          title={current.draft.answer || current.title}
          subtitle={current.draft.answer ? current.title : undefined}
          range={current.draft}
          onCancel={() => setPicking(false)}
          onKeep={(range) => {
            updateDraft(current.videoId, range)
            setPicking(false)
          }}
        />
      )}

      <div
        className={`${editor.screen} ${styles.layout} ${current ? styles.withSheet : ''}`}
        hidden={picking}
      >
        <section className={editor.panel}>
          <div className={styles.header}>
            <button
              type="button"
              className={editor.iconButton}
              onClick={() => guard(() => navigate(back.to))}
              aria-label={back.label}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <h1 className={editor.title}>Importer depuis YouTube</h1>
          </div>

          <div className={styles.urlRow}>
            <div className={styles.url}>
              <LinkIcon size={18} aria-hidden="true" />
              <input
                type="text"
                className={editor.input}
                value={videoUrl}
                aria-label="Lien d'une vidéo ou d'une playlist"
                aria-invalid={!!urlError}
                aria-describedby={urlError ? 'youtube-url-error' : undefined}
                placeholder="https://www.youtube.com/playlist?list=…"
                disabled={loading}
                onChange={(e) => {
                  setVideoUrl(e.target.value)
                  setUrlError(null)
                }}
                onKeyDown={(e) => e.key === 'Enter' && !loading && handleLoad()}
              />
            </div>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={handleLoad}
              disabled={loading}
            >
              {loading ? (
                <Loader2 size={18} className={editor.spinner} aria-hidden="true" />
              ) : (
                <Download size={18} aria-hidden="true" />
              )}
              {loading ? 'Chargement…' : 'Charger'}
            </button>
            {isPlaylist && videos.length > 0 && (
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary} ${hasAi ? editor.white : ''}`}
                onClick={() => void proposeAll()}
                disabled={
                  isProposing ||
                  (themes.length === 0 && !hasAi) ||
                  videos.every((v) => v.draft.answer.trim())
                }
                title={themes.length === 0 && !hasAi ? 'Choisis d’abord le thème' : undefined}
              >
                <BatchIcon
                  size={18}
                  className={isProposing ? editor.spinner : undefined}
                  aria-hidden="true"
                />
                {isProposing ? 'Recherche…' : hasAi ? 'Remplir avec l’IA' : 'Proposer les réponses'}
              </button>
            )}
          </div>
          {urlError && (
            <p id="youtube-url-error" className={styles.error} role="alert">
              {urlError}
            </p>
          )}

          {videos.length === 0 ? (
            <EmptyState plain icon={ListVideo} title="Aucune vidéo" />
          ) : (
            <>
              <ThemeChips categories={categories} selected={themes} onChange={setThemes} />
              <div className={styles.tools}>
                <span role="status">
                  {`${selectedCount} sur ${videos.length}`}
                  {unanswered > 0 && ` · ${unanswered} sans réponse`}
                </span>
                <button
                  type="button"
                  className={editor.chip}
                  onClick={() =>
                    setVideos((all) =>
                      all.map((v) => ({ ...v, selected: selectedCount < videos.length }))
                    )
                  }
                >
                  {selectedCount < videos.length ? 'Tout cocher' : 'Tout décocher'}
                </button>
                <button type="button" className={editor.chip} onClick={clear}>
                  Effacer la liste
                </button>
              </div>
              <ul className={styles.rows}>
                {videos.map((video) => {
                  const state = stateOf(video)
                  return (
                    <li key={video.videoId} data-current={video === current || undefined}>
                      <button
                        type="button"
                        className={styles.rowButton}
                        aria-current={video === current || undefined}
                        onClick={() => setCurrentId(video.videoId)}
                      >
                        <img src={video.thumbnailUrl} alt="" loading="lazy" />
                        <b>{video.draft.answer || '?'}</b>
                        <span className={styles.rowTitle}>
                          {video.draft.fields.song || video.title}
                        </span>
                        <span
                          className={styles.state}
                          data-ok={state.ok || undefined}
                          title={video.proposal && `Proposé par ${video.proposal.source}`}
                        >
                          {state.ok ? (
                            <Check size={17} aria-hidden="true" />
                          ) : (
                            <CircleHelp size={17} aria-hidden="true" />
                          )}
                          <span>{state.label}</span>
                        </span>
                      </button>
                      <input
                        type="checkbox"
                        className={editor.switch}
                        checked={video.selected}
                        onChange={() =>
                          updateVideo(video.videoId, (v) => ({ ...v, selected: !v.selected }))
                        }
                        aria-label={`Importer « ${video.title} »`}
                      />
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>

        {current && currentDraft && (
          <section className={`${editor.panel} ${styles.sheet}`} aria-label={current.title}>
            <div className={styles.scroll}>
              <ExtractPreview
                key={current.videoId}
                videoId={current.videoId}
                draft={current.draft}
              />
              <div className={styles.videoRow}>
                <span className={styles.range}>
                  <Scissors size={18} aria-hidden="true" />
                  {rangeLabel(current.draft)}
                </span>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  onClick={() => setPicking(true)}
                >
                  <Maximize2 size={16} aria-hidden="true" />
                  Choisir l’extrait
                </button>
              </div>
              <p className={styles.videoTitle}>{current.title}</p>
              <AnswerSuggestions
                key={`aide-${current.videoId}`}
                title={current.title}
                categories={themes}
                answer={current.draft.answer}
                auto={!isPlaylist}
                onFill={(suggestion) => {
                  const chosen = adoptTheme(suggestion.category)
                  updateVideo(current.videoId, (v) => ({
                    ...v,
                    draft: fillEmpty(
                      { ...v.draft, categories: chosen },
                      suggestion,
                      kindOf(chosen, categories)
                    ),
                  }))
                }}
                onPick={(suggestion) =>
                  updateVideo(current.videoId, (v) => ({
                    ...v,
                    proposal: undefined,
                    draft: pickSuggestion({ ...v.draft, categories: themes }, suggestion, kind),
                  }))
                }
              >
                <a
                  href={current.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={editor.iconButton}
                  title="Ouvrir sur YouTube"
                  aria-label="Ouvrir la vidéo sur YouTube"
                >
                  <ExternalLink size={18} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  className={editor.iconButton}
                  onClick={() => removeVideo(current)}
                  title="Retirer cette vidéo"
                  aria-label={`Retirer « ${current.title} »`}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </AnswerSuggestions>
              <ExtractForm
                key={`fiche-${current.videoId}`}
                narrow
                draft={currentDraft}
                onChange={(patch) => updateDraft(current.videoId, patch)}
                mediaUrl={current.videoUrl}
                categories={categories}
                bank={bank}
              />
            </div>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}
              onClick={handleImport}
              disabled={progress !== null || themes.length === 0 || toImport.length === 0}
            >
              {progress ? (
                <Loader2 size={20} className={editor.spinner} aria-hidden="true" />
              ) : (
                <Plus size={20} aria-hidden="true" />
              )}
              <span aria-live="polite">
                {progress
                  ? `Ajout… ${progress.current}/${progress.total}`
                  : `Ajouter ${toImport.length} extrait${toImport.length > 1 ? 's' : ''}`}
              </span>
            </button>
          </section>
        )}
      </div>
    </>
  )
}
