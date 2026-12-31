import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import styles from '@/pages/EditorPage/QuestionEditor.module.scss'
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowRight,
  CircleDashed,
  Folder,
  Plus,
  Scissors,
  Search,
  SearchX,
  Square,
  Trash2,
  Unlink,
  WandSparkles,
  X,
} from 'lucide-react'
import type { Category, CategoryInfo, Question } from '@/types'
import BackLink from '@/components/common/BackLink'
import EmptyState from '@/components/common/EmptyState'
import ThemeIcon from '@/components/common/ThemeIcon'
import AnswerSuggestions from '@/components/editor/AnswerSuggestions'
import ExtractForm from '@/components/editor/ExtractForm'
import ExtractPreview from '@/components/editor/ExtractPreview'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import { useHasAi } from '@/components/editor/useHasAi'
import { useUnsavedGuard } from '@/components/editor/useUnsavedGuard'
import {
  categoriesOf,
  draftError,
  draftOf,
  fillEmpty,
  isIncomplete,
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
import { hasAllWords, normalizeAnswer } from '@/utils/answerNormalization'
import { getYouTubeInfo, getYouTubeMetadata, isYouTubeUrl, looksStill } from '@/utils/youtube'
import { themeLookOf } from '@/lib/game/themeLook'
import { QuestionService } from '@/services/questionService'
import { loadCategories } from '@/services/categoryService'
import {
  describeLinkIssue,
  loadLinkIssues,
  questionKey,
  restoreFromTrash,
  type LinkIssue,
} from '@/services/extractService'

type Filter = 'all' | 'todo' | 'broken'

interface View {
  category: Category | 'all'
  search: string
  filter: Filter
  selected: string | null
  /** La saisie en cours : le « Précédent » du navigateur ne la perd pas */
  draft: ExtractDraft | null
}

// Gardée le temps d'aller importer ou jouer, et de revenir
const FIRST_VIEW: View = {
  category: 'all',
  search: '',
  filter: 'all',
  selected: null,
  draft: null,
}
let lastView = FIRST_VIEW
export const forgetEditorView = () => {
  lastView = FIRST_VIEW
}

/** Les lignes montrées d'abord ; la suite arrive en défilant (plus de 1 100 extraits) */
const ROWS = 60

const VIDEO_MISSING = 'Vidéo introuvable, ou interdite hors de YouTube.'

interface QuestionEditorProps {
  questions: Question[]
  onOpenCategories?: () => void
}

export default function QuestionEditor({ questions, onOpenCategories }: QuestionEditorProps) {
  const navigate = useNavigate()
  const hasAi = useHasAi()
  const [bank, setBank] = useState<Question[]>(questions)
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [linkIssues, setLinkIssues] = useState<Record<string, LinkIssue>>({})

  const [category, setCategory] = useState(lastView.category)
  const [search, setSearch] = useState(lastView.search)
  const [filter, setFilter] = useState(lastView.filter)
  const [selected, setSelected] = useState(lastView.selected)
  const [draft, setDraft] = useState(lastView.draft)
  const [videoTitle, setVideoTitle] = useState<{ url: string; title: string | null } | null>(null)
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)
  // « Compléter les N avec l'IA » : la fiche se remplit toute seule, la personne enregistre
  const [completing, setCompleting] = useState(false)
  const sheetRef = useRef<HTMLElement>(null)

  useEffect(() => {
    let cancelled = false
    void loadLinkIssues().then((issues) => !cancelled && setLinkIssues(issues))
    void loadCategories().then((cats) => {
      if (cancelled) return
      setCategories(cats)
      // Le thème retenu a pu être supprimé entre-temps
      setCategory((kept) => (cats.some((c) => c.id === kept) ? kept : 'all'))
    })
    return () => {
      cancelled = true
    }
  }, [])

  const inTheme = useMemo(
    () => (category === 'all' ? bank : bank.filter((q) => categoriesOf(q).includes(category))),
    [bank, category]
  )
  const todo = useMemo(
    () => new Set(inTheme.filter((q) => isIncomplete(q, categories)).map(questionKey)),
    [inTheme, categories]
  )
  const brokenCount = useMemo(
    () => inTheme.filter((q) => linkIssues[questionKey(q)]).length,
    [inTheme, linkIssues]
  )

  const list = useMemo(() => {
    const query = search.toLowerCase().trim()
    // « pokemon » trouve « Pokémon »
    const plain = normalizeAnswer(query)
    return inTheme.filter((q) => {
      if (filter === 'todo' && !todo.has(questionKey(q))) return false
      if (filter === 'broken' && !linkIssues[questionKey(q)]) return false
      if (!query) return true
      const names = categoriesOf(q).map((id) => categories.find((c) => c.id === id)?.name ?? id)
      const texts = [
        q.answer,
        q.hint ?? '',
        ...(q.aliases ?? []),
        ...Object.values(q.fields ?? {}),
        ...names,
      ]
      return (
        q.mediaUrl.toLowerCase().includes(query) ||
        texts.some(
          (text) =>
            text.toLowerCase().includes(query) ||
            (plain !== '' && normalizeAnswer(text).includes(plain))
        ) ||
        // Un duo, par ses deux artistes
        hasAllWords(q.fields?.artist ?? '', query)
      )
    })
  }, [inTheme, todo, linkIssues, filter, search, categories])

  const question = bank.find((q) => questionKey(q) === selected) ?? null
  const base = useMemo(() => question && draftOf(question), [question])
  const shown = draft ?? base
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(base)

  // Toujours une fiche ouverte : la première de la liste à défaut
  const firstKey = list[0] ? questionKey(list[0]) : null
  useEffect(() => {
    if (question || !firstKey) return
    setSelected(firstKey)
    setDraft(null)
  }, [question, firstKey])

  useEffect(() => {
    lastView = { category, search, filter, selected, draft: dirty ? draft : null }
  }, [category, search, filter, selected, draft, dirty])

  // Le titre de la vidéo : la base des propositions
  const videoId = shown ? videoIdOf(shown.mediaUrl) : null
  const swapped = !!question && !!shown && isSwapped(shown, question)
  const mediaUrl = swapped ? videoId && watchUrlOf(videoId) : question?.mediaUrl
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
    lastView = { ...lastView, draft: null }
  })

  const open = (key: string | null) => {
    setSelected(key)
    setDraft(null)
    // Sur petit écran, la fiche est sous la liste
    if (window.matchMedia?.('(max-width: 899px)').matches) {
      sheetRef.current?.scrollIntoView({ block: 'start' })
    }
  }

  // Stable : la liste ne se redessine pas à chaque frappe dans la fiche
  const openRowRef = useRef<(key: string) => void>(() => {})
  openRowRef.current = (key) => key !== selected && guard(() => open(key))
  const openRow = useCallback((key: string) => openRowRef.current(key), [])

  // `?video=…&debut=…` : le crayon d'un son de la Bibliothèque. Lu une fois, puis retiré.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const video = params.get('video')
    if (!video) return
    setParams({}, { replace: true })
    const start = Number(params.get('debut'))
    const wanted = bank.find((q) => videoIdOf(q.mediaUrl) === video && (q.startTime ?? 0) === start)
    if (!wanted) {
      toast.error('Cet extrait n’est plus dans la banque.')
      return
    }
    if (questionKey(wanted) === selected) return
    guard(() => {
      setCategory('all')
      setFilter('all')
      setSearch(wanted.answer)
      open(questionKey(wanted))
    })
  }, [])

  const nextKey = () => {
    const at = list.findIndex((q) => questionKey(q) === selected)
    const next = list[at + 1]
    return next ? questionKey(next) : null
  }

  const save = async (thenNext: boolean) => {
    if (!question || !shown || saving) return
    const next = nextKey()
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
        const key = questionKey(question)
        const saved = await QuestionService.updateQuestion(
          key,
          questionOf(shown, categories, question)
        )
        setBank((all) => all.map((q) => (questionKey(q) === key ? saved : q)))
        // Le serveur oublie aussi l'état de l'ancien lien
        if (swapped) setLinkIssues(({ [key]: _repaired, ...others }) => others)
        setDraft(null)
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
    if (!thenNext) return
    if (next) open(next)
    else setCompleting(false)
  }

  const remove = async () => {
    if (!question) return
    // Sans « Êtes-vous sûr ? » : l'extrait part à la corbeille, « Annuler » le remet (A-09)
    const key = questionKey(question)
    const next = nextKey()
    try {
      await QuestionService.deleteQuestion(key)
      setBank((all) => all.filter((q) => questionKey(q) !== key))
      setSelected(next)
      setDraft(null)
      toast(`« ${question.answer} » est dans la corbeille (30 jours).`, {
        action: {
          label: 'Annuler',
          onClick: async () => {
            try {
              const restored = await restoreFromTrash(key)
              setBank((all) => [...all, restored])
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

  const startCompleting = () => {
    const first = inTheme.find((q) => todo.has(questionKey(q)))
    if (!first) return
    setSearch('')
    setFilter('todo')
    setCompleting(true)
    open(questionKey(first))
  }

  const change = (patch: Partial<ExtractDraft>) =>
    setDraft((current) => {
      const from = current ?? base
      return from && { ...from, ...patch }
    })

  const changeVideo = (url: string) => {
    if (!question || !shown) return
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

  const issue = question && !swapped ? linkIssues[questionKey(question)] : undefined
  const knownTitle = videoTitle?.url === mediaUrl ? videoTitle : null
  const title = knownTitle ? knownTitle.title || question?.answer || '' : ''

  const filters: { id: Filter; label: string; count: number; Icon?: typeof Unlink }[] = [
    { id: 'all', label: 'Tout', count: inTheme.length },
    { id: 'todo', label: 'À compléter', count: todo.size, Icon: CircleDashed },
    { id: 'broken', label: 'Liens à réparer', count: brokenCount, Icon: Unlink },
  ]

  return (
    <>
      {dialog}
      {picking && question && shown && videoId && (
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
      <div className={`${editor.screen} ${styles.layout}`} hidden={picking}>
        <section className={`${editor.panel} ${styles.list}`} aria-label="Extraits">
          <BackLink to="/bibliotheque" label="Bibliothèque" />
          <div className={styles.listHeader}>
            <h1 className={editor.title}>Extraits</h1>
            <button
              type="button"
              className={editor.iconButton}
              onClick={() => guard(() => onOpenCategories?.())}
              aria-label="Gérer les thèmes"
              title="Gérer les thèmes"
            >
              <Folder size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary} ${styles.import}`}
              onClick={() => guard(() => navigate('/editeur/importer'))}
            >
              <Plus size={18} aria-hidden="true" />
              Importer
            </button>
          </div>

          <div className={styles.search}>
            <Search size={18} aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chercher"
              aria-label="Chercher un extrait"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Effacer la recherche">
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            className={styles.theme}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Thème"
          >
            <option value="all">Tous les thèmes</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <div className={styles.filters} role="group" aria-label="Filtrer">
            {filters.map(({ id, label, count, Icon }) =>
              // Plus rien à réparer : la pastille part, sauf si c'est elle qui filtre
              id === 'broken' && count === 0 && filter !== id ? null : (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  data-filter={id}
                  title={id === 'broken' ? label : undefined}
                  onClick={() => setFilter(id)}
                >
                  {Icon && <Icon size={17} aria-hidden="true" />}
                  <span className={id === 'broken' ? 'iozy-sr-only' : undefined}>{label}</span>{' '}
                  <small>{count}</small>
                </button>
              )
            )}
          </div>

          {list.length === 0 ? (
            <EmptyState plain icon={SearchX} title="Aucun extrait" />
          ) : (
            <Rows list={list} selected={selected} linkIssues={linkIssues} onOpen={openRow} />
          )}

          {completing ? (
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => setCompleting(false)}
            >
              <Square size={16} fill="currentColor" aria-hidden="true" />
              Arrêter
            </button>
          ) : (
            hasAi &&
            todo.size > 0 && (
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary}`}
                onClick={() => guard(startCompleting)}
              >
                <WandSparkles size={18} aria-hidden="true" />
                Compléter {todo.size > 1 ? `les ${todo.size}` : 'le dernier'} avec l’IA
              </button>
            )
          )}
        </section>

        {question && shown && (
          <section
            ref={sheetRef}
            className={`${editor.panel} ${styles.sheet}`}
            aria-label={`Extrait « ${question.answer} »`}
          >
            <div className={styles.scroll}>
              <div className={styles.head}>
                <ExtractPreview key={`${selected} ${videoId}`} videoId={videoId} draft={shown} />
                <div className={styles.headText}>
                  <h2>{shown.answer || 'Sans réponse'}</h2>
                  <p>{subtitleOf(shown)}</p>
                  <AnswerSuggestions
                    key={selected}
                    title={title}
                    categories={shown.categories}
                    answer={shown.answer}
                    auto={completing && todo.has(questionKey(question))}
                    onFill={(suggestion) =>
                      setDraft((current) => {
                        const from = current ?? draftOf(question)
                        return fillEmpty(from, suggestion, kindOf(from.categories, categories))
                      })
                    }
                    onPick={(suggestion) =>
                      setDraft((current) => {
                        const from = current ?? draftOf(question)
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
                  <Unlink size={18} aria-hidden="true" />
                  <span>
                    <b>{describeLinkIssue(issue).label}</b> {describeLinkIssue(issue).detail}
                  </span>
                </p>
              )}

              <ExtractForm
                key={selected}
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
                className={`${ds.btn} ${ds.btnSecondary}`}
                onClick={() => void save(false)}
                disabled={saving}
              >
                Enregistrer
              </button>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}
                onClick={() => void save(true)}
                disabled={saving}
              >
                <ArrowRight size={20} aria-hidden="true" />
                Enregistrer et suivant
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function errorText(error: unknown): string {
  if (!(error instanceof Error)) return 'Erreur inconnue.'
  return error.message.includes('Failed to fetch')
    ? 'Erreur de connexion au serveur. Vérifie ta connexion internet.'
    : error.message
}

interface RowsProps {
  list: Question[]
  selected: string | null
  linkIssues: Record<string, LinkIssue>
  onOpen: (key: string) => void
}

/** Les extraits de la liste. La saisie dans la fiche ne la redessine pas. */
const Rows = memo(function Rows({ list, selected, linkIssues, onOpen }: RowsProps) {
  const [limit, setLimit] = useState(ROWS)
  const rootRef = useRef<HTMLDivElement>(null)
  const at = list.findIndex((q) => questionKey(q) === selected)
  const count = Math.max(limit, at + 10)

  useEffect(() => {
    rootRef.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' })
  }, [selected, list])

  return (
    <div
      ref={rootRef}
      className={styles.rows}
      data-testid="extract-list"
      onScroll={(e) => {
        const { scrollTop, clientHeight, scrollHeight } = e.currentTarget
        if (count < list.length && scrollTop + clientHeight > scrollHeight - 800) {
          setLimit(count + ROWS)
        }
      }}
    >
      {list.slice(0, count).map((q) => {
        const key = questionKey(q)
        const theme = categoriesOf(q)[0]
        const issue = linkIssues[key]
        return (
          <button
            key={key}
            type="button"
            className={styles.rowButton}
            aria-current={key === selected || undefined}
            onClick={() => onOpen(key)}
          >
            <span
              className={styles.rowIcon}
              style={{ '--tone': themeLookOf(theme).tone } as CSSProperties}
            >
              <ThemeIcon categoryId={theme} size={18} />
            </span>
            <span className={styles.rowText}>
              <b>{q.answer}</b>
              <small>{subtitleOf(q)}</small>
            </span>
            {issue && (
              <span
                className={styles.rowIssue}
                data-status={issue.status}
                title={describeLinkIssue(issue).label}
                data-testid={`link-issue-${key}`}
              >
                <Unlink size={16} aria-hidden="true" />
                <span className="iozy-sr-only">{describeLinkIssue(issue).label}</span>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
})
