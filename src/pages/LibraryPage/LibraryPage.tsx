import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  Check,
  CloudOff,
  Library as LibraryIcon,
  ListChecks,
  ListVideo,
  Loader2,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
  WandSparkles,
  X,
} from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import {
  EPOCHS,
  blanksOf,
  videoIdOf,
  type ExtractDraft,
  type Gap,
} from '@/components/editor/extractDraft'
import { useHasAi } from '@/components/editor/useHasAi'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useStable } from '@/hooks/useStable'
import {
  FIRST_VIEW,
  blocksOf,
  filterRows,
  hintsFor,
  isClean,
  isSong,
  plain,
  themesIn,
  reasonsOf,
  tooLong,
  twinsOf,
  type Block,
  type Hint,
  type ListId,
  type Reason,
  type Row,
  type SortKey,
  type View,
} from '@/lib/bank/rows'
import { isSongTheme } from '@/lib/game/modes'
import { themeNameOf } from '@/lib/game/subThemes'
import { universesOf, type Universe } from '@/lib/game/universes'
import AddForm from '@/pages/LibraryPage/AddForm'
import Banner from '@/pages/LibraryPage/Banner'
import { SoundVideo, isSameSound, useSoundPlayer } from '@/pages/LibraryPage/player'
import ProposeForm from '@/pages/LibraryPage/ProposeForm'
import Rail, { LISTS } from '@/pages/LibraryPage/Rail'
import SoundSheet, { type SheetHandle } from '@/pages/LibraryPage/SoundSheet'
import SoundTable, { GAP_LABEL, type RowActions } from '@/pages/LibraryPage/SoundTable'
import SoundWindow from '@/pages/LibraryPage/SoundWindow'
import ThemeDialog from '@/pages/LibraryPage/ThemeDialog'
import { sons, useLibrary } from '@/pages/LibraryPage/useLibrary'
import type { Category } from '@/types'

const COVERS = 6
/** Au-delà, supprimer se confirme, même si « Annuler » les remet */
const MANY = 20
const MISSING: Partial<Record<Gap, string>> = {
  answer: 'Il manque le titre.',
  theme: 'Il manque le thème.',
  artist: 'Il manque l’artiste.',
}

// Gardée le temps d'aller jouer, et de revenir
let lastView = FIRST_VIEW
export const forgetLibraryView = () => {
  lastView = FIRST_VIEW
}

/** Ce qu'une ancienne adresse demande d'ouvrir */
export interface LibraryState {
  list?: ListId
  propose?: boolean
}

const listView = (list: ListId): View => ({
  ...FIRST_VIEW,
  list,
  // Le plus urgent, ou l'ordre d'arrivée
  sort: list === 'gaps' ? 'title' : null,
})

const REASON_LABEL: Record<Reason, string> = {
  flags: 'Signalés',
  link: 'Liens à réparer',
  long: 'Trop longs',
}

const isMusic = (scope: string, universes: Universe[]) => {
  const themes = themesIn(scope, universes)
  return !!themes && themes.length > 0 && themes.every(isSongTheme)
}

const isTyping = (target: EventTarget | null) =>
  target instanceof Element && target.matches('input, select, textarea')

/** Un identifiant a parfois des guillemets : pas de sélecteur */
const lineOf = (id: string) =>
  [...document.querySelectorAll<HTMLElement>('[data-id]')].find((line) => line.dataset.id === id)

/**
 * `/bibliotheque` : tous les sons du jeu, à chercher, trier, écouter. Un éditeur a la même page,
 * avec ses outils en plus : ce qu'il y a à traiter en haut des thèmes, et la fiche de chaque son.
 */
export default function LibraryPage() {
  const asked = useLocation().state as LibraryState | null
  const lib = useLibrary()
  const { editable, infos } = lib
  const phone = useMediaQuery('(max-width: 1023px)')
  const hasAi = useHasAi()

  const [view, setView] = useState<View>(() => (asked?.list ? listView(asked.list) : lastView))
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState<{ id: string; focus?: Gap } | null>(null)
  const [dragged, setDragged] = useState<Row[]>([])
  const [adding, setAdding] = useState(false)
  const [proposing, setProposing] = useState(asked?.propose === true)
  const [theme, setTheme] = useState<{ id?: Category } | null>(null)
  const [removing, setRemoving] = useState<Row[] | null>(null)
  const sheetRef = useRef<SheetHandle>(null)
  /** La place de la fiche dans la liste : gardée quand son son en sort */
  const placeRef = useRef(0)
  const player = useSoundPlayer(editing !== null)
  const editingRef = useRef<string>(undefined)
  editingRef.current = editing?.id
  const addingRef = useRef(adding)
  addingRef.current = adding

  useEffect(() => {
    document.title = 'Bibliothèque · IozyTest'
  }, [])
  useEffect(() => {
    lastView = view
  }, [view])

  /* ---- Ce qu'on voit ---- */

  const sources = useMemo(
    () => ({
      review: lib.rows.filter((row) => reasonsOf(row).length > 0),
      gaps: lib.rows.filter((row) => row.gaps.length > 0),
      proposals: lib.proposed,
      imports: lib.imported,
    }),
    [lib.rows, lib.proposed, lib.imported]
  )
  const list = editable ? view.list : null
  const source = list ? sources[list] : lib.rows
  // La liste se redessine après la frappe, jamais avant elle
  const query = useDeferredValue(view.query)
  const wanted = useMemo((): View => ({ ...view, list, query }), [view, list, query])

  const universes = useMemo(() => {
    const filled = new Set(lib.rows.flatMap((row) => row.themes))
    // Un thème vide se voit chez l'éditeur seulement : il vient peut-être de le créer
    return universesOf(
      [
        ...new Set([
          ...infos.map((info) => info.id).filter((id) => editable || filled.has(id)),
          ...filled,
        ]),
      ],
      infos
    )
  }, [lib.rows, infos, editable])
  const themes = useMemo(() => themesIn(view.scope, universes), [view.scope, universes])
  const shown = useMemo(() => filterRows(source, wanted, themes), [source, wanted, themes])
  const blocks = useMemo(() => blocksOf(shown, wanted, infos), [shown, wanted, infos])
  const ordered = useMemo(() => blocks.flatMap((block) => block.rows), [blocks])

  const counts = useMemo(() => {
    const found = new Map([['', lib.rows.length]])
    const add = (key: string) => found.set(key, (found.get(key) ?? 0) + 1)
    for (const row of lib.rows) row.themes.forEach(add)
    for (const { id, categories } of universes) {
      const inside = lib.rows.filter((row) => row.themes.some((t) => categories.includes(t)))
      found.set(`univers:${id}`, inside.length)
    }
    return found
  }, [lib.rows, universes])
  const epochs = useMemo(() => {
    const rows = filterRows(source, wanted, themes, 'epochs')
    return EPOCHS.map((name) => ({ name, count: rows.filter((r) => r.epoch === name).length }))
  }, [source, wanted, themes])
  const mostEpoch = Math.max(1, ...epochs.map((epoch) => epoch.count))
  const music = isMusic(view.scope, universes)
  const styleChips = useMemo(() => {
    if (!music || list) return []
    const found = new Map<string, number>()
    for (const row of filterRows(source, wanted, themes, 'style')) {
      for (const style of row.styles) found.set(style, (found.get(style) ?? 0) + 1)
    }
    return [...found].sort((a, b) => b[1] - a[1])
  }, [music, list, source, wanted, themes])
  const gapChips = useMemo(
    () =>
      list !== 'gaps'
        ? []
        : (Object.keys(GAP_LABEL) as Gap[])
            .map((gap) => ({ gap, count: source.filter((row) => row.gaps.includes(gap)).length }))
            .filter(({ gap, count }) => count > 0 || view.gap === gap),
    [list, source, view.gap]
  )
  const reasonChips = useMemo(
    () =>
      list !== 'review'
        ? []
        : (Object.keys(REASON_LABEL) as Reason[])
            .map((reason) => ({
              reason,
              count: source.filter((row) => reasonsOf(row).includes(reason)).length,
            }))
            .filter(({ reason, count }) => count > 0 || view.reason === reason),
    [list, source, view.reason]
  )
  const hints = useMemo(
    () => (list ? [] : hintsFor(query, lib.rows, EPOCHS, infos)),
    [list, query, lib.rows, infos]
  )
  const covers = useMemo(
    () =>
      blocksOf(
        shown,
        { ...wanted, list: null, query: '', sort: music ? 'artist' : 'title', asc: true },
        infos
      )
        .filter((block) => block.section !== '—')
        .sort((a, b) => b.rows.length - a.rows.length)
        .slice(0, COVERS),
    [shown, wanted, music, infos]
  )

  const twins = useMemo(
    () =>
      new Map(
        [...lib.proposed, ...lib.imported].map((row) => [row.id, twinsOf(row, lib.rows, infos)])
      ),
    [lib.proposed, lib.imported, lib.rows, infos]
  )
  const clean = list === 'imports' ? shown.filter((r) => isClean(r, twins.get(r.id) ?? [])) : []

  /* ---- La fiche ---- */

  const sheetRow =
    editable && editing
      ? [...lib.rows, ...lib.proposed, ...lib.imported].find((row) => row.id === editing.id)
      : undefined
  const sheetDraft = sheetRow && lib.draftOfRow(sheetRow)
  const at = sheetRow ? ordered.findIndex((row) => row.id === sheetRow.id) : -1
  useEffect(() => {
    if (at >= 0) placeRef.current = at
  }, [at])
  const before = ordered[(at < 0 ? placeRef.current : at) - 1]
  const after = at < 0 ? ordered[placeRef.current] : ordered[at + 1]
  const mini = !!list

  const leave = () => sheetRef.current?.leave() ?? true

  /** Montre une fiche, ou aucune ; celle d'avant est déjà réglée */
  const show = (row: Row | undefined, focus?: Gap) => {
    if (!row) return setEditing(null)
    if (!isSameSound(row, player.now)) player.stop()
    setEditing({ id: row.id, focus })
    const block = blocks.find((b) => b.rows.length > 1 && b.rows.some((r) => r.id === row.id))
    if (block) setOpen((all) => new Set([...all, block.key]))
    window.setTimeout(() => lineOf(row.id)?.scrollIntoView?.({ block: 'nearest' }))
  }
  const edit = (row: Row, focus?: Gap) => {
    if (editing?.id === row.id && !focus) return true
    if (editing?.id !== row.id && !leave()) return false
    show(row, focus ?? (list === 'gaps' ? row.gaps[0] : undefined))
    return true
  }
  /** Ferme la fiche ; le son continue, avec la suite de la liste */
  const close = () => {
    if (!leave()) return false
    setEditing(null)
    if (list) player.stop()
    else player.follow(ordered)
    return true
  }
  /** Le son d'après dans la liste, une fois ceux-là partis */
  const afterAll = (gone: Row[]) => {
    const ids = new Set(gone.map((row) => row.id))
    const from = at < 0 ? placeRef.current : at
    return (
      ordered.slice(from).find((row) => !ids.has(row.id)) ??
      ordered
        .slice(0, from)
        .filter((row) => !ids.has(row.id))
        .at(-1)
    )
  }
  /** Ces sons quittent la liste : la fiche passe au suivant s'il en était */
  const pass = (gone: Row[]) => {
    setPicked(new Set())
    if (editing && gone.some((row) => row.id === editing.id))
      show(list ? afterAll(gone) : undefined)
  }

  /* ---- Changer de vue ---- */

  const change = (next: View) => {
    if (!leave()) return
    setEditing(null)
    setPicked(new Set())
    if (list || next.list) player.stop()
    setView(next)
  }
  const goTo = (scope: string) => {
    const songs = isMusic(scope, universes)
    const kept = view.sort === 'year' || (view.sort === 'theme' && !themesIn(scope, universes))
    change({
      ...view,
      scope,
      list: null,
      gap: null,
      reason: null,
      query: '',
      style: songs ? view.style : null,
      ...(kept ? {} : { sort: songs ? 'artist' : 'title', asc: true }),
    })
  }
  const openList = (id: ListId) => {
    if (view.list === id) return goTo('')
    change(listView(id))
  }
  const sortBy = (sort: SortKey) =>
    setView({ ...view, sort, asc: view.sort === sort ? !view.asc : true })
  const patchView = (patch: Partial<View>) => {
    setPicked(new Set())
    setView({ ...view, ...patch })
  }
  /** L'artiste choisi dans la recherche : on y va une fois la liste rangée */
  const goalRef = useRef('')
  const follow = ({ kind, value }: Hint) => {
    if (kind === 'scope') return goTo(value)
    if (kind === 'epoch') return patchView({ epochs: [value], query: '' })
    if (kind === 'style') return patchView({ style: value, query: '' })
    const key = `artiste|${plain(value) || value}`
    const here = filterRows(lib.rows, { ...FIRST_VIEW }, themes).some(
      (row) => row.artists[0] && plain(row.artists[0]) === plain(value)
    )
    setOpen((all) => new Set([...all, key]))
    goalRef.current = key
    patchView({
      ...FIRST_VIEW,
      scope: here ? view.scope : '',
      sort: 'artist',
    })
  }
  useEffect(() => {
    if (!goalRef.current || wanted.query) return
    lineOf(goalRef.current)?.scrollIntoView?.({ block: 'start' })
    goalRef.current = ''
  }, [blocks, wanted.query])

  /* ---- Écouter ---- */

  const listen = (rows: Row[], row?: Row) => {
    if (rows.length === 0 || !leave()) return
    setEditing(null)
    player.play(rows, row)
  }
  const shuffle = () =>
    listen(
      ordered
        .map((row) => ({ row, rank: Math.random() }))
        .sort((a, b) => a.rank - b.rank)
        .map(({ row }) => row)
    )
  /** Une œuvre, puis le reste de la liste */
  const playCover = ({ rows }: Block) => {
    const inside = new Set(rows)
    listen([...rows, ...ordered.filter((row) => !inside.has(row))])
  }
  /** Un son sans sa file : on vérifie, on compare */
  const hear = (row: Row) => {
    if (isSameSound(row, player.now)) player.toggle()
    else player.play([row])
  }

  /* ---- Traiter ---- */

  const accept = (rows: Row[]) => {
    const given: Record<string, ExtractDraft> = {}
    const current = rows.find((row) => row.id === editing?.id)
    if (current && sheetRef.current) {
      given[current.id] = sheetRef.current.draft()
      lib.keepDraft(current, given[current.id])
    }
    const missing = (row: Row) => (given[row.id] ? blanksOf(given[row.id], infos) : row.gaps)
    const ready = rows.filter((row) => missing(row).length === 0)
    const blank = rows.find((row) => missing(row).length > 0)
    if (ready.length === 0 && blank) {
      toast.error(MISSING[missing(blank)[0]], { id: 'sheet' })
      show(blank, missing(blank)[0])
      return
    }
    pass(ready)
    void lib.accept(ready, given)
  }
  const refuse = (rows: Row[]) => {
    pass(rows)
    lib.refuse(rows)
  }
  const remove = (rows: Row[]) => {
    pass(rows)
    void lib.remove(rows)
  }
  const askRemove = (rows: Row[]) => (rows.length > MANY ? setRemoving(rows) : remove(rows))
  const moveTo = (rows: Row[], id: Category) => {
    if (!leave()) return
    setPicked(new Set())
    void lib.changeMany(rows, () => ({ categories: [id] }), `dans ${themeNameOf(id, infos)}`)
  }
  const validate = (rows: Row[]) => {
    setPicked(new Set())
    for (const row of rows) {
      if (row.issue && row.issue.status !== 'dead') void lib.clearIssue(row)
    }
    const long = rows.filter(tooLong)
    if (long.length === 0) return
    void lib.changeMany(long, () => ({ checked: true }), long.length > 1 ? 'sont bons' : 'est bon')
  }
  const styleAs = (rows: Row[], style: string) => {
    if (!leave()) return
    setPicked(new Set())
    void lib.changeMany(
      rows,
      ({ tags }) => ({ tags: [...tags.filter((tag) => EPOCHS.includes(tag)), style] }),
      `en ${style}`
    )
  }

  const play = useStable((row: Row) => {
    const working = editable && (!!list || !!editing)
    if (working && !edit(row)) return
    if (isSameSound(row, player.now)) player.toggle()
    else player.play(working ? [row] : ordered, row)
  })
  const playBlock = useStable((block: Block) => {
    if (!editing && block.rows.some((row) => isSameSound(row, player.now))) player.toggle()
    else listen(ordered, block.rows[0])
  })
  const toggleBlock = useStable((key: string) =>
    setOpen((all) => {
      const next = new Set(all)
      if (!next.delete(key)) next.add(key)
      return next
    })
  )
  const pick = useStable((rows: Row[]) =>
    setPicked((all) => {
      const next = new Set(all)
      const every = rows.every((row) => all.has(row.id))
      for (const row of rows) {
        if (every) next.delete(row.id)
        else next.add(row.id)
      }
      return next
    })
  )
  const pickedRows = ordered.filter((row) => picked.has(row.id))
  const drag = useStable((event: DragEvent, rows: Row[]) => {
    const moved = picked.has(rows[0].id) ? pickedRows : rows
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', moved.map((row) => row.title).join('\n'))
    const ghost = document.createElement('div')
    ghost.className = styles.ghost
    ghost.textContent = moved.length > 1 ? sons(moved.length) : moved[0].title
    document.body.append(ghost)
    event.dataTransfer.setDragImage(ghost, 16, 16)
    window.setTimeout(() => ghost.remove())
    // Après le départ du geste : changer la page pendant l'annulerait
    window.setTimeout(() => setDragged(moved))
  })
  const dragEnd = useStable(() => setDragged([]))
  const editRow = useStable((row: Row, focus?: Gap) => void edit(row, focus))
  const acceptRow = useStable((row: Row) => accept([row]))
  const refuseRow = useStable((row: Row) => refuse([row]))
  const validateRow = useStable((row: Row) => validate([row]))
  const actions = useMemo(
    (): RowActions => ({
      play,
      playBlock,
      toggleBlock,
      edit: editRow,
      pick,
      drag,
      dragEnd,
      accept: acceptRow,
      refuse: refuseRow,
      validate: validateRow,
    }),
    [play, playBlock, toggleBlock, editRow, pick, drag, dragEnd, acceptRow, refuseRow, validateRow]
  )

  const onKey = useStable((event: KeyboardEvent) => {
    if (event.defaultPrevented || document.querySelector('[role="dialog"], [role="alertdialog"]')) {
      return
    }
    if (event.key === 'Escape') setPicked(new Set())
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onKey])

  /* ---- Dessin ---- */

  const scopeTheme = view.scope.startsWith('univers:') ? undefined : view.scope || undefined
  const title = list
    ? LISTS.find(({ id }) => id === list)!.name
    : scopeTheme
      ? themeNameOf(scopeTheme, infos)
      : (universes.find((u) => `univers:${u.id}` === view.scope)?.name ?? 'Bibliothèque')
  const knownTheme = infos.some((info) => info.id === scopeTheme) ? scopeTheme : undefined
  /** Le thème d'un son qu'on ajoute ici ; dans un univers, celui qu'on y voit le plus */
  const addTheme = useMemo(() => {
    const ids = (themes ?? []).filter((id) => infos.some((info) => info.id === id))
    const seen = (id: Category) => ordered.filter((row) => row.themes.includes(id)).length
    return ids.sort((a, b) => seen(b) - seen(a)).at(0)
  }, [themes, infos, ordered])
  const editTheme = editable && !list && knownTheme ? () => setTheme({ id: knownTheme }) : undefined
  const primary = `${ds.btn} ${ds.btnPrimary}`
  const secondary = `${ds.btn} ${ds.btnSecondary}`

  const addButton = lib.canEdit ? (
    <button
      type="button"
      className={primary}
      onClick={() => setAdding(true)}
      disabled={!editable}
      aria-label="Ajouter"
    >
      <Plus size={19} strokeWidth={2.5} aria-hidden="true" />
      {!phone && 'Ajouter'}
    </button>
  ) : (
    <button
      type="button"
      className={primary}
      onClick={() => setProposing(true)}
      aria-label="Proposer"
    >
      <Plus size={19} strokeWidth={2.5} aria-hidden="true" />
      {!phone && 'Proposer'}
    </button>
  )
  const addAll = clean.length > 0 && picked.size === 0 && (
    <button
      type="button"
      className={primary}
      onClick={() => accept(clean)}
      aria-label={`Ajouter ${sons(clean.length)}`}
    >
      <Check size={18} strokeWidth={3} aria-hidden="true" />
      {phone ? clean.length : `Ajouter ${sons(clean.length)}`}
    </button>
  )

  const rail = (
    <Rail
      phone={phone}
      view={{ ...view, list }}
      universes={universes}
      infos={infos}
      counts={counts}
      reported={sources.review.some((row) => row.issue)}
      lists={{
        review: editable ? sources.review.length : 0,
        gaps: editable ? sources.gaps.length : 0,
        proposals: editable ? sources.proposals.length : 0,
        imports: editable ? sources.imports.length : 0,
      }}
      onScope={goTo}
      onList={openList}
      dragging={dragged.length > 0}
      onDrop={(id) => {
        moveTo(dragged, id)
        setDragged([])
      }}
    />
  )

  const searchBox = (
    <div className={styles.search} role="search">
      <Search size={19} aria-hidden="true" />
      <input
        type="text"
        value={view.query}
        onChange={(event) => patchView({ query: event.target.value })}
        placeholder="Titre, artiste, époque, style"
        aria-label="Chercher un son"
        autoComplete="off"
      />
      {view.query && (
        <button
          type="button"
          className={editor.iconButton}
          onClick={() => patchView({ query: '' })}
          aria-label="Effacer la recherche"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  )

  /** Un lien collé dans « Ajouter » : sa fiche, ou la liste des vidéos d'une playlist */
  const loadLink = async (url: string) => {
    const waiting = lib.imported.find((row) => row.video === videoIdOf(url))
    const ids = waiting ? [waiting.id] : await lib.loadVideos(url, addTheme ?? null)
    if (ids.length === 0 || !addingRef.current) return
    setAdding(false)
    if (ids.length > 1) return change(listView('imports'))
    player.stop()
    setEditing({ id: ids[0] })
  }
  const closeWindow = () => {
    if (sheetRow) return void close()
    setAdding(false)
    setProposing(false)
  }
  /** Le même son, déjà là : on va l'écouter */
  const hearTwin = (row: Row) => {
    closeWindow()
    listen([row])
  }
  const fillLabel = hasAi ? 'Remplir avec l’IA' : 'Suggérer les réponses'
  const FillIcon = lib.suggesting ? Loader2 : hasAi ? WandSparkles : Search
  const fillButton = list === 'imports' && shown.some((row) => !row.title) && (
    <button
      type="button"
      className={secondary}
      onClick={lib.suggestAll}
      disabled={lib.suggesting}
      aria-busy={lib.suggesting}
      aria-label={fillLabel}
    >
      <FillIcon
        size={18}
        className={lib.suggesting ? editor.spinner : undefined}
        aria-hidden="true"
      />
      {!phone && fillLabel}
    </button>
  )

  const epochBar = (
    <div className={styles.epochs} role="group" aria-label="Époque">
      {epochs.map(({ name, count }) => {
        const on = view.epochs.includes(name)
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            aria-label={`${name}, ${sons(count)}`}
            title={`${name} · ${sons(count)}`}
            disabled={count === 0 && !on}
            style={{ '--w': `${(100 * count) / mostEpoch}%` } as CSSProperties}
            onClick={() =>
              patchView({
                epochs: on ? view.epochs.filter((e) => e !== name) : [...view.epochs, name],
              })
            }
          >
            {name === 'Avant 1980' ? '< 80' : name.replace('Années ', '')}
          </button>
        )
      })}
    </div>
  )

  const songsPicked = pickedRows.length > 0 && pickedRows.every(isSong)
  const allStyles = [...new Set(lib.rows.flatMap((row) => (isSong(row) ? row.styles : [])))]
  const inbox = list === 'proposals' || list === 'imports'
  const pickBar = (
    <div className={styles.pickBar} role="toolbar" aria-label="Sons choisis">
      <button
        type="button"
        className={editor.iconButton}
        onClick={() => setPicked(new Set())}
        aria-label="Ne plus choisir"
        title="Ne plus choisir"
      >
        <X size={19} aria-hidden="true" />
      </button>
      <b role="status">
        {pickedRows.length} choisi{pickedRows.length > 1 && 's'}
      </b>
      <button
        type="button"
        className={editor.iconButton}
        onClick={() => setPicked(new Set(ordered.map((row) => row.id)))}
        aria-label="Tout choisir"
        title="Tout choisir"
      >
        <ListChecks size={20} aria-hidden="true" />
      </button>
      <select
        className={styles.menu}
        value=""
        aria-label="Thème des sons choisis"
        onChange={(event) => moveTo(pickedRows, event.target.value)}
      >
        <option value="" disabled hidden>
          Thème
        </option>
        {infos.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      {songsPicked && allStyles.length > 0 && (
        <select
          className={styles.menu}
          value=""
          aria-label="Style des sons choisis"
          onChange={(event) => styleAs(pickedRows, event.target.value)}
        >
          <option value="" disabled hidden>
            Style
          </option>
          {allStyles.map((style) => (
            <option key={style}>{style}</option>
          ))}
        </select>
      )}
      {inbox ? (
        <>
          <button type="button" className={secondary} onClick={() => refuse(pickedRows)}>
            {list === 'proposals' ? 'Refuser' : 'Retirer'}
          </button>
          <button type="button" className={primary} onClick={() => accept(pickedRows)}>
            <Check size={18} strokeWidth={3} aria-hidden="true" />
            Ajouter
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className={`${editor.iconButton} ${styles.danger}`}
            onClick={() => askRemove(pickedRows)}
            aria-label="Supprimer"
            title="Supprimer"
          >
            <Trash2 size={19} aria-hidden="true" />
          </button>
          {list === 'review' && (
            <button
              type="button"
              className={secondary}
              onClick={() => validate(pickedRows)}
              aria-label="C’est bon"
            >
              <Check size={18} strokeWidth={3} aria-hidden="true" />
              {!phone && 'C’est bon'}
            </button>
          )}
        </>
      )}
    </div>
  )

  const chips = [
    ...hints.map((hint) => (
      <button
        key={`${hint.kind}|${hint.value}`}
        type="button"
        className={styles.chip}
        data-hint
        onClick={() => follow(hint)}
      >
        {hint.label} <small>{hint.count}</small>
      </button>
    )),
    ...styleChips.map(([style, count]) => (
      <button
        key={style}
        type="button"
        className={styles.chip}
        aria-pressed={view.style === style}
        onClick={() => patchView({ style: view.style === style ? null : style })}
      >
        {style} <small>{count}</small>
      </button>
    )),
    ...(reasonChips.length > 1 || view.reason
      ? reasonChips.map(({ reason, count }) => (
          <button
            key={reason}
            type="button"
            className={styles.chip}
            aria-pressed={view.reason === reason}
            onClick={() => {
              if (leave()) {
                setEditing(null)
                patchView({ reason: view.reason === reason ? null : reason })
              }
            }}
          >
            {REASON_LABEL[reason]} <small>{count}</small>
          </button>
        ))
      : []),
    ...(gapChips.length > 1 || view.gap
      ? gapChips.map(({ gap, count }) => (
          <button
            key={gap}
            type="button"
            className={styles.chip}
            aria-pressed={view.gap === gap}
            onClick={() => {
              if (leave()) {
                setEditing(null)
                patchView({ gap: view.gap === gap ? null : gap })
              }
            }}
          >
            {GAP_LABEL[gap]} <small>{count}</small>
          </button>
        ))
      : []),
  ]

  const sortMenu = phone && !list && (
    <div className={styles.sort}>
      <select
        className={styles.menu}
        value={view.sort ?? 'title'}
        aria-label="Trier par"
        onChange={(event) => setView({ ...view, sort: event.target.value as SortKey, asc: true })}
      >
        <option value="title">Titre</option>
        <option value="artist">Artiste</option>
        <option value="year">Année</option>
        {view.sort === 'theme' && <option value="theme">Thème</option>}
      </select>
      <button
        type="button"
        className={editor.iconButton}
        onClick={() => setView({ ...view, asc: !view.asc })}
        aria-label={view.asc ? 'Ordre croissant' : 'Ordre décroissant'}
      >
        {view.asc ? (
          <ArrowDown size={18} aria-hidden="true" />
        ) : (
          <ArrowUp size={18} aria-hidden="true" />
        )}
      </button>
    </div>
  )

  const picking = editable && pickedRows.length > 0
  const tools = picking ? (
    pickBar
  ) : list === 'imports' ? (
    <>
      {!phone && addButton}
      {fillButton}
    </>
  ) : list === 'proposals' ? null : (
    <>
      {searchBox}
      {!list && !phone && epochBar}
      {sortMenu}
      {!list && !phone && addButton}
    </>
  )

  const empty =
    lib.status === 'down' ? (
      <EmptyState
        icon={CloudOff}
        title="La bibliothèque ne répond pas"
        action={
          <button type="button" className={secondary} onClick={lib.load}>
            Réessayer
          </button>
        }
      />
    ) : list === 'imports' ? (
      <EmptyState icon={ListVideo} title="Aucune vidéo" />
    ) : list ? (
      <EmptyState icon={Check} title="Tout est bon" />
    ) : (
      <EmptyState
        icon={lib.rows.length > 0 ? SearchX : LibraryIcon}
        title={lib.rows.length > 0 ? 'Aucun son trouvé' : 'Pas encore de son'}
      />
    )

  const playing = !!player.now && !mini
  const canPlay = !list && ordered.length > 0
  return (
    <div className={styles.page} data-playing={playing || undefined} data-testid="library">
      {!phone && rail}
      <main className={styles.main}>
        {playing && !phone && <h1 className="iozy-sr-only">{title}</h1>}
        {(!phone || playing) && (
          <Banner
            title={title}
            theme={scopeTheme ?? themes?.[0]}
            count={lib.status === 'ready' ? ordered.length : null}
            mini={mini}
            covers={covers}
            player={player}
            onPlayAll={canPlay ? () => listen(ordered) : undefined}
            onShuffle={canPlay && ordered.length > 1 ? shuffle : undefined}
            onPlayBlock={playCover}
            onEdit={
              editable
                ? (row) => {
                    const own = lib.rows.find((one) => isSameSound(one, row))
                    if (own) edit(own)
                  }
                : undefined
            }
            onEditTheme={editTheme}
          >
            {addAll}
          </Banner>
        )}
        {phone && (
          <header className={styles.phoneHead}>
            <h1>
              {title}
              {editTheme && (
                <button
                  type="button"
                  className={editor.iconButton}
                  onClick={editTheme}
                  aria-label="Modifier le thème"
                >
                  <Pencil size={18} aria-hidden="true" />
                </button>
              )}
              {lib.status === 'ready' && (
                <small role="status">{ordered.length.toLocaleString('fr-FR')}</small>
              )}
            </h1>
            {list && addAll}
            {(!list || list === 'imports') && addButton}
          </header>
        )}
        {tools && <div className={styles.tools}>{tools}</div>}
        {phone && rail}
        {phone && !list && epochBar}
        {!picking && chips.length > 0 && <div className={styles.chips}>{chips}</div>}
        {lib.status === 'loading' && !editable ? (
          <div role="status" aria-busy="true" className={styles.waiting}>
            <span className="iozy-sr-only">Chargement de la bibliothèque…</span>
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="iozy-skeleton" aria-hidden="true" />
            ))}
          </div>
        ) : (
          <SoundTable
            blocks={blocks}
            view={wanted}
            infos={infos}
            canEdit={editable}
            phone={phone}
            open={open}
            picked={picked}
            now={player.now}
            on={player.on}
            current={sheetRow?.id}
            twins={twins}
            actions={actions}
            onSort={sortBy}
            empty={empty}
          />
        )}
      </main>

      {(sheetDraft || adding || proposing) && (
        <SoundWindow
          onClose={closeWindow}
          onKeyDown={(event) => {
            const next =
              event.key === 'ArrowDown' ? after : event.key === 'ArrowUp' ? before : undefined
            if (!sheetRow || !next || isTyping(event.target)) return
            event.preventDefault()
            edit(next)
          }}
        >
          {editing && sheetRow && sheetDraft ? (
            <SoundSheet
              key={`${sheetRow.id}|${lib.version}`}
              ref={sheetRef}
              row={sheetRow}
              base={sheetDraft}
              question={sheetRow.src ? undefined : lib.questionOfRow(sheetRow.id)}
              url={lib.urlOfRow(sheetRow)}
              bank={lib.bank ?? []}
              infos={infos}
              rows={lib.rows}
              player={player}
              onNext={after && (() => edit(after))}
              list={list}
              start={editing}
              onSave={(draft) =>
                lib.save(sheetRow.id, draft).catch((error) => {
                  // On est déjà passé à un autre son : sa saisie l'attend dans sa fiche
                  if (editingRef.current !== sheetRow.id) {
                    toast.error(`« ${sheetRow.title} » n’est pas enregistré`, {
                      id: `saved-${sheetRow.id}`,
                      duration: 20000,
                      action: { label: 'Rouvrir', onClick: () => editRow(sheetRow) },
                    })
                  }
                  throw error
                })
              }
              onDraft={(draft) => lib.keepDraft(sheetRow, draft)}
              onAddTheme={() => setTheme({})}
              onPlay={hear}
              onClose={() => void close()}
              onRemove={() => remove([sheetRow])}
              onClear={() => {
                if (!leave()) return
                pass([sheetRow])
                void lib.clearIssue(sheetRow)
              }}
              onAccept={() => accept([sheetRow])}
              onRefuse={() => refuse([sheetRow])}
            />
          ) : adding ? (
            <AddForm
              infos={infos}
              rows={lib.rows}
              theme={addTheme}
              busy={lib.loading}
              onLoad={(url) => void loadLink(url)}
              onHear={hearTwin}
            />
          ) : (
            <ProposeForm infos={infos} rows={lib.rows} theme={addTheme} onHear={hearTwin} />
          )}
        </SoundWindow>
      )}
      {player.now && <SoundVideo player={player} sheet={!!sheetRow} />}

      {theme && (
        <ThemeDialog
          infos={infos}
          id={theme.id}
          group={universes.find((u) => `univers:${u.id}` === view.scope)?.id}
          onDone={(id) => {
            setTheme(null)
            lib.themesChanged()
            // Créé depuis une fiche : c'est pour elle
            if (id && sheetRow) return sheetRef.current?.setTheme(id)
            // Supprimé : on revient à tout ; créé : on y va
            if (id !== theme.id) goTo(id ?? '')
          }}
          onClose={() => setTheme(null)}
        />
      )}
      <ConfirmDialog
        isOpen={removing !== null}
        title={`Supprimer ${sons(removing?.length ?? 0)} ?`}
        message="Ils restent 30 jours à la corbeille."
        confirmText="Supprimer"
        cancelText="Garder"
        onConfirm={() => {
          if (removing) remove(removing)
          setRemoving(null)
        }}
        onCancel={() => setRemoving(null)}
      />
    </div>
  )
}
