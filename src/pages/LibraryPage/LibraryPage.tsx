import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import browse from '@/styles/shared/Browse.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import {
  CircleDashed,
  CloudOff,
  Flag,
  Folder,
  Inbox,
  Library,
  Pencil,
  Play,
  Plus,
  Search,
  SearchX,
  Unlink,
  WandSparkles,
  X,
} from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import EditSheet, { forgetDraft, keptKey } from '@/pages/LibraryPage/EditSheet'
import WorkSheet from '@/pages/LibraryPage/WorkSheet'
import {
  categoriesOf,
  isIncomplete,
  searchExtracts,
  subtitleOf,
  videoIdOf,
} from '@/components/editor/extractDraft'
import { useHasAi } from '@/components/editor/useHasAi'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useKept } from '@/hooks/useKept'
import { useProposalCount } from '@/lib/bank/proposalCount'
import { universesOf } from '@/lib/game/universes'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { loadCategories } from '@/services/categoryService'
import {
  describeLinkIssue,
  loadLinkIssues,
  questionKey,
  type LinkIssue,
} from '@/services/extractService'
import {
  countSounds,
  describeWork,
  libraryApi,
  searchWorks,
  soundKey,
  type Work,
} from '@/services/libraryService'
import { QuestionService } from '@/services/questionService'
import { DEFAULT_CATEGORIES, type CategoryInfo, type Question } from '@/types'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'

type Todo = 'incomplete' | 'flagged' | 'broken'

// Gardée le temps d'aller importer ou jouer, et de revenir
const FIRST_VIEW = { query: '', universe: null as string | null, todo: null as Todo | null }
let lastView = FIRST_VIEW
export const forgetLibraryView = () => {
  lastView = FIRST_VIEW
  forgetDraft()
}

/**
 * `/bibliotheque` : tous les sons du jeu, une carte par œuvre ; on cherche, on écoute. Un éditeur
 * les corrige sur place, et filtre les extraits à traiter (une carte par extrait).
 */
export default function LibraryPage() {
  // undefined : en route ; null : le serveur ne répond pas
  const [works, setWorks] = useKept<Work[] | null | undefined>('library', undefined)
  const [infos, setInfos] = useKept<CategoryInfo[]>('categories', DEFAULT_CATEGORIES)
  const [query, setQuery] = useState(lastView.query)
  const [universe, setUniverse] = useState(lastView.universe)
  const [open, setOpen] = useState<Work | null>(null)
  const canEdit = useCanEdit() === true
  // La banque, réservée à qui peut l'éditer : sans elle, on écoute seulement
  const [bank, setBank] = useKept<Question[] | null>('bank', null)
  const [issues, setIssues] = useKept<Record<string, LinkIssue>>('link-issues', {})
  const [todo, setTodo] = useState(lastView.todo)
  /** L'extrait dont la fiche est ouverte ; une saisie laissée en partant la rouvre */
  const [editing, setEditing] = useState(keptKey)
  const [completing, setCompleting] = useState(false)
  /** L'œuvre ouverte l'est pour corriger : rien ne se lance tout seul */
  const [silent, setSilent] = useState(false)
  /** Le dernier son corrigé : on y revient en fermant sa fiche */
  const [lastSound, setLastSound] = useState<string | null>(null)
  const hasAi = useHasAi()
  const waiting = useProposalCount()

  const load = () => {
    setWorks((known) => known ?? undefined)
    libraryApi.works().then(setWorks, () => setWorks((known) => known ?? null))
  }
  useEffect(() => {
    document.title = 'Bibliothèque · IozyTest'
    load()
    void loadCategories().then((list) => list.length > 0 && setInfos(list))
  }, [])

  useEffect(() => {
    if (!canEdit) return
    let cancelled = false
    void loadLinkIssues().then((found) => !cancelled && setIssues(found))
    QuestionService.getAllQuestions().then(
      (all) => !cancelled && setBank(all),
      (error) => {
        if (cancelled || QuestionService.isUnauthorized(error)) return
        toast.error('Les extraits ne se chargent pas : rien n’est modifiable pour l’instant.')
      }
    )
    return () => {
      cancelled = true
    }
  }, [canEdit])

  useEffect(() => {
    lastView = { query, universe, todo }
  }, [query, universe, todo])

  const universes = useMemo(
    () => universesOf([...new Set((works ?? []).flatMap((work) => work.categories))], infos),
    [works, infos]
  )
  // La liste se redessine après la frappe, jamais avant elle
  const wanted = useDeferredValue(query)
  const inTheme = universes.find((u) => u.id === universe)?.categories
  const shown = useMemo(() => searchWorks(works ?? [], wanted, inTheme), [works, wanted, inTheme])

  const bySound = useMemo(
    () =>
      new Map(
        (bank ?? []).map((q) => [
          soundKey({ video: videoIdOf(q.mediaUrl) ?? '', start: q.startTime ?? 0 }),
          questionKey(q),
        ])
      ),
    [bank]
  )
  const extracts = useMemo(
    () =>
      (bank ?? []).filter((q) => !inTheme || categoriesOf(q).some((id) => inTheme.includes(id))),
    [bank, inTheme]
  )
  const todos = useMemo(
    () => ({
      incomplete: extracts.filter((q) => isIncomplete(q, infos)),
      // Le plus signalé d'abord
      flagged: extracts
        .filter((q) => issues[questionKey(q)]?.flags)
        .sort((a, b) => issues[questionKey(b)].flags! - issues[questionKey(a)].flags!),
      broken: extracts.filter((q) => (issues[questionKey(q)]?.status ?? 'ok') !== 'ok'),
    }),
    [extracts, infos, issues]
  )
  // Un extrait par carte : ceux à traiter, ou ce que la recherche ne trouve sur aucune œuvre
  // (un indice, un lien, un extrait hors du jeu)
  const flat = useMemo(() => {
    if (todo) return searchExtracts(todos[todo], wanted, infos)
    const found = wanted.trim() && shown.length === 0 ? searchExtracts(extracts, wanted, infos) : []
    return found.length > 0 ? found : null
  }, [todo, todos, wanted, shown, extracts, infos])
  const count = flat ? flat.length : countSounds(shown)

  const question = bank?.find((q) => questionKey(q) === editing)
  const next = todo && flat?.[flat.findIndex((q) => questionKey(q) === editing) + 1]
  const closeEdit = () => {
    setEditing(null)
    setCompleting(false)
    setOpen(null)
  }
  /** Retour aux sons de l'œuvre, sans relancer la lecture */
  const backToWork = () => {
    setEditing(null)
    setSilent(true)
  }
  const openWork = useCallback((work: Work) => {
    setLastSound(null)
    setSilent(false)
    setOpen(work)
  }, [])
  /** Le titre d'une carte : la fiche de son seul son, ou ses sons à choisir */
  const editWork = useCallback(
    (work: Work) => {
      const only = work.sounds.length === 1 && bySound.get(soundKey(work.sounds[0]))
      if (only) return setEditing(only)
      setLastSound(null)
      setSilent(true)
      setOpen(work)
    },
    [bySound]
  )
  const refresh = () => void libraryApi.works().then(setWorks, () => {})
  // Relue après un enregistrement : l'œuvre a pu changer, ou partir
  const opened = open && (shown.find((work) => work.id === open.id) ?? null)
  // Plusieurs sons : on revient au choix ; un seul, à sa recherche
  const finishEdit = opened && opened.sounds.length > 1 ? backToWork : closeEdit

  const choices = [{ id: null, name: 'Tout' }, ...universes]

  return (
    <div className={browse.screen}>
      <header className={browse.head}>
        <h1 className={browse.title}>
          Bibliothèque
          {works && (
            <small role="status">
              {count.toLocaleString('fr-FR')} son{count > 1 && 's'}
            </small>
          )}
        </h1>
        {canEdit ? (
          <nav className={styles.manage} aria-label="Banque de sons">
            <Link to="/editeur/themes" className={`${ds.btn} ${ds.btnSecondary}`}>
              <Folder size={18} aria-hidden="true" />
              Thèmes
            </Link>
            <Link to="/editeur/propositions" className={`${ds.btn} ${ds.btnSecondary}`}>
              <Inbox size={18} aria-hidden="true" />
              Propositions
              {waiting > 0 && <span className={styles.badge}>{waiting}</span>}
            </Link>
            <Link to="/editeur/importer" className={`${ds.btn} ${ds.btnPrimary}`}>
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              Importer
            </Link>
          </nav>
        ) : (
          <Link to="/bibliotheque/proposer" className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}>
            <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
            Proposer un son
          </Link>
        )}
      </header>

      <div className={styles.tools}>
        <div className={styles.search}>
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Titre, artiste"
            aria-label="Chercher un titre ou un artiste"
            autoComplete="off"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Effacer la recherche">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        {universes.length > 1 && (
          <div
            className={page.seg}
            role="radiogroup"
            aria-label="Univers"
            onKeyDown={radioGroupKeys}
          >
            {choices.map(({ id, name }) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={universe === id}
                tabIndex={universe === id ? 0 : -1}
                onClick={() => setUniverse(id)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {bank && (
          <div className={styles.todos} role="group" aria-label="À traiter">
            {TODOS.map(({ id, label, Icon }) =>
              // Plus rien à traiter : la pastille part, sauf si c'est elle qui filtre
              todos[id].length === 0 && todo !== id ? null : (
                <button
                  key={id}
                  type="button"
                  aria-pressed={todo === id}
                  onClick={() => setTodo(todo === id ? null : id)}
                >
                  <Icon size={17} aria-hidden="true" />
                  {label} <small>{todos[id].length}</small>
                </button>
              )
            )}
            {hasAi && todo === 'incomplete' && flat && flat.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCompleting(true)
                  setEditing(questionKey(flat[0]))
                }}
              >
                <WandSparkles size={17} aria-hidden="true" />
                Compléter avec l’IA
              </button>
            )}
          </div>
        )}
      </div>

      {works === undefined ? (
        <div role="status" aria-busy="true" className={styles.waiting}>
          <span className="iozy-sr-only">Chargement de la bibliothèque…</span>
          <div className={styles.works} aria-hidden="true">
            {Array.from({ length: 20 }, (_, i) => (
              <div key={i} className={`iozy-skeleton ${styles.skeleton}`} />
            ))}
          </div>
        </div>
      ) : works === null ? (
        <EmptyState
          icon={CloudOff}
          title="La bibliothèque ne répond pas"
          action={
            <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={load}>
              Réessayer
            </button>
          }
        />
      ) : flat && flat.length > 0 ? (
        <Extracts list={flat} issues={issues} onOpen={setEditing} />
      ) : flat || shown.length === 0 ? (
        <EmptyState
          icon={works.length > 0 ? SearchX : Library}
          title={works.length > 0 ? 'Aucun son trouvé' : 'Pas encore de son'}
        />
      ) : (
        <Works works={shown} infos={infos} onOpen={openWork} onEdit={bank ? editWork : undefined} />
      )}
      {opened && !question && (
        <WorkSheet
          work={opened}
          infos={infos}
          at={lastSound}
          silent={silent}
          canEdit={(sound) => bySound.has(soundKey(sound))}
          onEdit={(sound) => {
            setLastSound(soundKey(sound))
            setEditing(bySound.get(soundKey(sound)) ?? null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {question && bank && (
        <EditSheet
          key={editing}
          question={question}
          bank={bank}
          categories={infos}
          issue={issues[questionKey(question)]}
          auto={completing}
          onNext={next ? () => setEditing(questionKey(next)) : undefined}
          onSaved={(saved, swapped) => {
            const key = questionKey(question)
            setBank((all) => all && all.map((q) => (questionKey(q) === key ? saved : q)))
            // Comme le serveur : une autre vidéo efface tout, une correction les drapeaux
            setIssues(({ [key]: issue, ...others }) =>
              swapped || !issue || issue.status === 'ok'
                ? others
                : { ...others, [key]: { ...issue, flags: 0 } }
            )
            refresh()
          }}
          onCleared={() => setIssues(({ [questionKey(question)]: _kept, ...others }) => others)}
          onRemoved={(removed) => {
            setBank((all) => all && all.filter((q) => q !== removed))
            finishEdit()
            refresh()
          }}
          onRestored={(restored) => {
            setBank((all) => all && [...all, restored])
            refresh()
          }}
          back={opened ? { title: opened.title, onClick: backToWork } : undefined}
          onDone={finishEdit}
          onClose={closeEdit}
        />
      )}
    </div>
  )
}

const TODOS: { id: Todo; label: string; Icon: typeof Unlink }[] = [
  { id: 'incomplete', label: 'À compléter', Icon: CircleDashed },
  { id: 'flagged', label: 'Signalés', Icon: Flag },
  { id: 'broken', label: 'Liens à réparer', Icon: Unlink },
]

/** Une carte par extrait, pour l'éditeur : un clic ouvre sa fiche */
const Extracts = memo(function Extracts({
  list,
  issues,
  onOpen,
}: {
  list: Question[]
  issues: Record<string, LinkIssue>
  onOpen: (key: string) => void
}) {
  return (
    <ul className={styles.works} data-testid="extracts">
      {list.map((q) => {
        const key = questionKey(q)
        const issue = issues[key] && describeLinkIssue(issues[key]).label
        const Icon = !issue ? Pencil : issues[key].status === 'ok' ? Flag : Unlink
        return (
          <li key={key}>
            <button type="button" className={styles.work} onClick={() => onOpen(key)}>
              <span className={styles.thumb}>
                <img
                  src={getYouTubeThumbnailUrl(videoIdOf(q.mediaUrl) ?? '')}
                  alt=""
                  loading="lazy"
                />
                <i data-status={issues[key]?.status}>
                  <Icon size={17} aria-hidden="true" />
                </i>
              </span>
              <b>{q.answer}</b>
              <small>{[issue, subtitleOf(q)].filter(Boolean).join(' · ')}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )
})

const FIRST_CARDS = 40

/**
 * Les cartes ; ouvrir une œuvre ou taper une lettre ne les redessine pas. Pour un éditeur
 * (`onEdit`), la vignette écoute et le titre corrige.
 */
const Works = memo(function Works({
  works,
  infos,
  onOpen,
  onEdit,
}: {
  works: Work[]
  infos: CategoryInfo[]
  onOpen: (work: Work) => void
  onEdit?: (work: Work) => void
}) {
  // Un millier de cartes : le premier écran d'abord, le reste juste après, sans bloquer le clic
  const all = useDeferredValue(true, false)
  return (
    <ul className={styles.works} data-testid="library">
      {(all ? works : works.slice(0, FIRST_CARDS)).map((work) => {
        const thumb = (
          <span className={styles.thumb}>
            <img src={getYouTubeThumbnailUrl(work.sounds[0].video)} alt="" loading="lazy" />
            <i>
              <Play size={17} fill="currentColor" aria-hidden="true" />
            </i>
          </span>
        )
        const text = (
          <>
            <b>{work.title}</b>
            <small>{describeWork(work, infos)}</small>
          </>
        )
        return (
          <li key={work.id}>
            {onEdit ? (
              <>
                <button
                  type="button"
                  className={styles.work}
                  onClick={() => onOpen(work)}
                  aria-label={`Écouter « ${work.title} »`}
                >
                  {thumb}
                </button>
                <button
                  type="button"
                  className={`${styles.work} ${styles.workTitle}`}
                  onClick={() => onEdit(work)}
                  title="Modifier"
                >
                  {text}
                  <Pencil size={16} aria-hidden="true" />
                </button>
              </>
            ) : (
              <button type="button" className={styles.work} onClick={() => onOpen(work)}>
                {thumb}
                {text}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
})
