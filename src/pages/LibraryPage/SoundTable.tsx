import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import {
  Fragment,
  memo,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  ClockAlert,
  Flag,
  Pencil,
  Play,
  Unlink,
  X,
} from 'lucide-react'
import ThemeIcon from '@/components/common/ThemeIcon'
import type { Gap } from '@/components/editor/extractDraft'
import {
  artistsLabel,
  isSong,
  pieceOf,
  tooLong,
  type Block,
  type ListId,
  type Row,
  type SortKey,
  type View,
} from '@/lib/bank/rows'
import { themeNameOf } from '@/lib/game/subThemes'
import { isSameSound } from '@/pages/LibraryPage/player'
import { issueLabel } from '@/pages/LibraryPage/SoundSheet'
import { twinsLabel } from '@/pages/LibraryPage/Twins'
import { sons } from '@/pages/LibraryPage/useLibrary'
import type { CategoryInfo } from '@/types'
import { formatTimecode } from '@/utils/timecode'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'

export const GAP_LABEL: Record<Gap, string> = {
  answer: 'Titre',
  theme: 'Thème',
  song: 'Chanson',
  artist: 'Artiste',
  year: 'Année',
  epoch: 'Époque',
  hint: 'Indice',
}

const FIRST_BLOCKS = 40
/** Au-delà, l'index des années saute de dix en dix */
const MAX_INDEX = 30

/** Ce qu'une ligne demande à la page */
export interface RowActions {
  play: (row: Row) => void
  playBlock: (block: Block) => void
  toggleBlock: (key: string) => void
  edit: (row: Row, focus?: Gap) => void
  pick: (rows: Row[]) => void
  drag: (event: DragEvent, rows: Row[]) => void
  dragEnd: () => void
  accept: (row: Row) => void
  refuse: (row: Row) => void
  /** À vérifier, et c'est bon */
  validate: (row: Row) => void
}

interface Layout {
  list: ListId | null
  byArtist: boolean
  phone: boolean
  canEdit: boolean
  artist: boolean
  theme: boolean
  /** « Proposé par » et ses deux boutons */
  author: boolean
  infos: CategoryInfo[]
}

interface SoundTableProps {
  blocks: Block[]
  view: View
  infos: CategoryInfo[]
  canEdit: boolean
  phone: boolean
  open: ReadonlySet<string>
  picked: ReadonlySet<string>
  /** Le son qui joue, et s'il joue */
  now: Row | null
  on: boolean
  /** La fiche ouverte */
  current?: string
  twins: Map<string, Row[]>
  actions: RowActions
  onSort: (key: SortKey) => void
  empty: ReactNode
}

export default function SoundTable({
  blocks,
  view,
  infos,
  canEdit,
  phone,
  open,
  picked,
  now,
  on,
  current,
  twins,
  actions,
  onSort,
  empty,
}: SoundTableProps) {
  const { sort, asc, list, scope } = view
  const rootRef = useRef<HTMLDivElement>(null)
  const layout = useMemo((): Layout => {
    const rows = blocks.flatMap((block) => block.rows)
    const withArtist = rows.filter((row) => row.artists.length > 0).length
    return {
      list,
      phone,
      canEdit,
      infos,
      byArtist: sort === 'artist' && !list && blocks.some((block) => block.byArtist),
      artist: list
        ? withArtist > 0 || rows.some((r) => r.gaps.includes('artist'))
        : withArtist > rows.length / 10,
      theme: (!!list || !scope || scope.startsWith('univers:')) && sort !== 'theme',
      author: list === 'proposals',
    }
  }, [blocks, list, phone, canEdit, infos, sort, scope])

  // Une autre liste se lit du début
  const place = JSON.stringify(view)
  const placeRef = useRef(place)
  useLayoutEffect(() => {
    if (placeRef.current === place) return
    placeRef.current = place
    rootRef.current?.querySelector('ul')?.scrollTo?.(0, 0)
  }, [place])

  // Près de deux mille lignes : le premier écran d'abord, le reste juste après
  const all = useDeferredValue(true, false)
  const sections = [...new Set(blocks.map((block) => block.section).filter(Boolean))] as string[]
  const index =
    sort === 'theme' || sections.length < 4
      ? []
      : sort === 'year' && sections.length > MAX_INDEX
        ? sections.filter(
            (s, i) => i === 0 || s === '—' || s.slice(0, 3) !== sections[i - 1].slice(0, 3)
          )
        : sections

  const cols = [
    '5.6rem',
    'minmax(0, 1.6fr)',
    layout.artist && 'minmax(0, 1.1fr)',
    layout.theme && 'minmax(0, 0.9fr)',
    list === 'proposals' ? layout.author && 'minmax(0, 0.6fr)' : '4rem',
    layout.author ? '5.1rem' : '2.6rem',
  ]
    .filter(Boolean)
    .join(' ')

  const head = (key: SortKey, label: string) => (
    <button type="button" onClick={() => onSort(key)} aria-pressed={sort === key}>
      {label}
      {sort === key &&
        (asc ? (
          <ArrowUp size={15} aria-hidden="true" />
        ) : (
          <ArrowDown size={15} aria-hidden="true" />
        ))}
    </button>
  )
  const titles = [
    <Fragment key="title">{head('title', list === 'imports' ? 'Réponse' : 'Titre')}</Fragment>,
    layout.artist && <Fragment key="artist">{head('artist', 'Artiste')}</Fragment>,
  ]

  return (
    <div
      ref={rootRef}
      className={styles.table}
      data-picking={picked.size > 0 || undefined}
      style={{ '--cols': cols } as CSSProperties}
    >
      {!phone && blocks.length > 0 && (
        <div className={styles.tableHead}>
          <span />
          {layout.byArtist ? titles.reverse() : titles}
          {layout.theme && head('theme', 'Thème')}
          {list === 'proposals' ? layout.author && <span>Proposé par</span> : head('year', 'Année')}
          {sort === 'theme' ? (
            <button
              type="button"
              onClick={() => onSort('title')}
              aria-label="Ne plus ranger par thème"
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : (
            <span />
          )}
        </div>
      )}
      <div className={styles.tableBody}>
        {blocks.length === 0 ? (
          empty
        ) : (
          <ul className={styles.rows} data-testid="sounds">
            {(all ? blocks : blocks.slice(0, FIRST_BLOCKS)).map((block, i) => {
              const isGroup = block.rows.length > 1
              const isOpen = open.has(block.key)
              return (
                <Fragment key={block.key}>
                  {block.section !== null && block.section !== blocks[i - 1]?.section && (
                    <li className={styles.section} data-section={block.section}>
                      {block.section}
                    </li>
                  )}
                  {isGroup && (
                    <GroupRow
                      block={block}
                      layout={layout}
                      open={isOpen}
                      on={on && !isOpen && block.rows.some((row) => isSameSound(row, now))}
                      current={!isOpen && block.rows.some((row) => isHere(row, current, now))}
                      picked={block.rows.every((row) => picked.has(row.id))}
                      actions={actions}
                    />
                  )}
                  {(!isGroup || isOpen) &&
                    block.rows.map((row) => (
                      <SoundRow
                        key={row.id}
                        row={row}
                        inside={isGroup ? (block.byArtist ? 'artist' : 'work') : undefined}
                        layout={layout}
                        on={on && isSameSound(row, now)}
                        current={isHere(row, current, now)}
                        picked={picked.has(row.id)}
                        twins={twins.get(row.id)}
                        actions={actions}
                      />
                    ))}
                </Fragment>
              )
            })}
          </ul>
        )}
        {index.length > 0 && (
          <nav className={styles.index} aria-label="Aller à">
            {index.map((section) => (
              <button
                key={section}
                type="button"
                onClick={() =>
                  rootRef.current
                    ?.querySelector(`[data-section="${section}"]`)
                    ?.scrollIntoView({ block: 'start' })
                }
              >
                {index === sections || section === '—' ? section : `${section.slice(0, 3)}0`}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}

const isHere = (row: Row, current: string | undefined, now: Row | null) =>
  current ? row.id === current : isSameSound(row, now)

/** Un clic sur un bouton de la ligne n'est pas un clic sur la ligne */
const onRow = (action: () => void) => (event: MouseEvent) => {
  if (!(event.target as Element).closest('button, input')) action()
}

function Thumb({
  video,
  label,
  on,
  onPlay,
  picked,
  onPick,
}: {
  video: string
  label: string
  on: boolean
  onPlay: () => void
  picked: boolean
  /** Choisir des lignes, pour un éditeur au bureau */
  onPick?: () => void
}) {
  return (
    <span className={styles.thumbCell}>
      <button
        type="button"
        className={styles.thumb}
        onClick={onPlay}
        aria-label={`Écouter ${label}`}
      >
        <img src={getYouTubeThumbnailUrl(video)} alt="" loading="lazy" />
        <i>{on ? <Bars /> : <Play size={18} fill="currentColor" aria-hidden="true" />}</i>
      </button>
      {onPick && (
        <input type="checkbox" checked={picked} onChange={onPick} aria-label={`Choisir ${label}`} />
      )}
    </span>
  )
}

const Bars = () => (
  <span className={styles.bars} aria-hidden="true">
    <b />
    <b />
    <b />
  </span>
)

/** Un générique trop long : sa durée, ou combien dans le groupe */
const LongMark = ({ children }: { children: ReactNode }) => (
  <span className={styles.long} title="Erreur possible : trop long pour un générique">
    <ClockAlert size={14} aria-hidden="true" />
    <span className="iozy-sr-only">Erreur possible, </span>
    {children}
  </span>
)

const SoundRow = memo(function SoundRow({
  row,
  inside,
  layout,
  on,
  current,
  picked,
  twins = [],
  actions,
}: {
  row: Row
  inside?: 'work' | 'artist'
  layout: Layout
  on: boolean
  current: boolean
  picked: boolean
  twins?: Row[]
  actions: RowActions
}) {
  const { list, phone, canEdit, infos } = layout
  const artists = artistsLabel(row)
  const piece = pieceOf(row)
  const label = row.title || row.videoTitle || ''
  // Rangé par artiste : son nom d'abord, le titre à côté
  const lead = layout.byArtist && !inside && row.artists.length > 0
  const others = inside === 'artist' ? row.artists.slice(1).join(', ') : ''
  const name = lead ? row.artists[0] : inside === 'work' ? piece || row.title : row.title
  const detail =
    inside === 'work' || lead ? '' : [piece, others && `avec ${others}`].filter(Boolean).join(' · ')
  const second = lead
    ? [row.title, piece].filter(Boolean).join(' · ')
    : inside === 'artist' || layout.byArtist
      ? ''
      : artists
  const warning =
    twins.length > 0 ? twinsLabel(row, twins) : list === 'review' ? issueLabel(row) : ''
  // Les manques qui n'ont pas leur colonne
  const hidden =
    list === 'gaps' ? row.gaps.filter((gap) => phone || gap === 'hint' || gap === 'song') : []
  const note = phone
    ? [detail, second, row.by, !detail && !artists && row.year].filter(Boolean).join(' · ')
    : detail || (row.title ? '' : row.videoTitle)

  const long = canEdit ? tooLong(row) : undefined

  const gapCell = (gap: Gap) => (
    <button
      type="button"
      className={styles.gap}
      onClick={() => actions.edit(row, gap)}
      aria-label={`${GAP_LABEL[gap]}, ${label}`}
    />
  )
  const yearGap = list && row.gaps.find((gap) => gap === 'year' || gap === 'epoch')

  return (
    <li
      className={styles.row}
      data-inside={inside}
      data-current={current || undefined}
      data-picked={picked || undefined}
      data-id={row.id}
      onClick={onRow(() => actions.play(row))}
      draggable={canEdit && !phone}
      onDragStart={(event) => actions.drag(event, [row])}
      onDragEnd={actions.dragEnd}
    >
      <Thumb
        video={row.video}
        label={label}
        on={on}
        onPlay={() => actions.play(row)}
        picked={picked}
        onPick={canEdit && !phone ? () => actions.pick([row]) : undefined}
      />
      <span className={styles.name}>
        <b data-missing={!row.title || undefined}>{name || 'Sans réponse'}</b>
        {warning || hidden.length > 0 ? (
          <small data-warn>{warning || hidden.map((gap) => GAP_LABEL[gap]).join(' · ')}</small>
        ) : row.unsure ? (
          <small data-new>À confirmer</small>
        ) : (
          (note || long) && (
            <small>
              {long && <LongMark>{formatTimecode(long)}</LongMark>}
              {note}
            </small>
          )
        )}
      </span>
      {!phone && (
        <>
          {layout.artist &&
            (list && row.gaps.includes('artist') ? gapCell('artist') : <span>{second}</span>)}
          {layout.theme &&
            (row.themes.length > 0 ? (
              <span className={styles.themes}>
                <ThemeIcon categoryId={row.themes[0]} size={18} />
                <span>{row.themes.map((id) => themeNameOf(id, infos)).join(', ')}</span>
              </span>
            ) : (
              gapCell('theme')
            ))}
          {list === 'proposals' ? (
            layout.author && <span>{row.by}</span>
          ) : yearGap ? (
            gapCell(yearGap)
          ) : (
            <span className={styles.year}>{row.year}</span>
          )}
        </>
      )}
      {!canEdit || (list === 'proposals' && !layout.author) ? (
        <span />
      ) : list === 'proposals' ? (
        <span className={styles.verdict}>
          <button
            type="button"
            onClick={() => actions.refuse(row)}
            aria-label={`Refuser ${label}`}
            title="Refuser"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => actions.accept(row)}
            aria-label={`Ajouter ${label}`}
            title="Ajouter"
          >
            <Check size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </span>
      ) : list === 'imports' ? (
        <button
          type="button"
          className={editor.iconButton}
          onClick={() => actions.refuse(row)}
          aria-label={`Retirer ${label}`}
          title="Retirer"
        >
          <X size={18} aria-hidden="true" />
        </button>
      ) : list === 'review' && row.issue?.status !== 'dead' ? (
        <span className={styles.verdict}>
          <button
            type="button"
            onClick={() => actions.validate(row)}
            aria-label={`${label} : c’est bon`}
            title="C’est bon"
          >
            <Check size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </span>
      ) : list ? (
        <span />
      ) : (
        <button
          type="button"
          className={`${editor.iconButton} ${styles.pencil}`}
          data-warn={row.issue ? true : undefined}
          onClick={() => actions.edit(row)}
          aria-label={`Modifier ${label}`}
          title={issueLabel(row) || 'Modifier'}
        >
          {!row.issue ? (
            <Pencil size={17} aria-hidden="true" />
          ) : row.issue.status === 'ok' ? (
            <Flag size={17} aria-hidden="true" />
          ) : (
            <Unlink size={17} aria-hidden="true" />
          )}
        </button>
      )}
    </li>
  )
})

const GroupRow = memo(function GroupRow({
  block,
  layout,
  open,
  on,
  current,
  picked,
  actions,
}: {
  block: Block
  layout: Layout
  open: boolean
  on: boolean
  current: boolean
  picked: boolean
  actions: RowActions
}) {
  const { rows, title, byArtist } = block
  const themes = [...new Set(rows.flatMap((row) => row.themes))]
  const years = rows
    .map((row) => row.year)
    .filter(Boolean)
    .sort()
  const long = layout.canEdit ? rows.filter(tooLong).length : 0
  const songs = byArtist && !open ? [...new Set(rows.map((row) => row.title))].join(', ') : ''
  return (
    <li
      className={styles.row}
      data-group
      data-id={block.key}
      data-current={current || undefined}
      data-picked={picked || undefined}
      onClick={onRow(() => actions.toggleBlock(block.key))}
      draggable={layout.canEdit && !layout.phone}
      onDragStart={(event) => actions.drag(event, rows)}
      onDragEnd={actions.dragEnd}
    >
      <Thumb
        video={rows[0].video}
        label={`tout, ${title}`}
        on={on}
        onPlay={() => actions.playBlock(block)}
        picked={picked}
        onPick={layout.canEdit && !layout.phone ? () => actions.pick(rows) : undefined}
      />
      <span className={styles.name}>
        <b>{title}</b>
        <small>
          {long > 0 && !open && <LongMark>{long}</LongMark>}
          {sons(rows.length)}
        </small>
      </span>
      {!layout.phone && (
        <>
          {layout.artist && <span>{songs}</span>}
          {layout.theme && (
            <span className={styles.themes}>
              {themes.map((id) => (
                <ThemeIcon key={id} categoryId={id} size={18} />
              ))}
              {themes.length === 1 && <span>{themeNameOf(themes[0], layout.infos)}</span>}
            </span>
          )}
          <span className={styles.year}>
            {years.length > 0 && !(byArtist && years[0] !== years.at(-1)) && years[0]}
          </span>
        </>
      )}
      <button
        type="button"
        className={`${editor.iconButton} ${styles.chevron}`}
        aria-expanded={open}
        onClick={() => actions.toggleBlock(block.key)}
        aria-label={`${open ? 'Replier' : 'Déplier'} ${title}`}
      >
        <ChevronRight size={19} aria-hidden="true" />
      </button>
    </li>
  )
})

/** « Haruka Kanata · OP2 · Asian Kung-Fu Generation · 2003 » */
export const describeRow = (row: Row) =>
  [pieceOf(row), artistsLabel(row), row.year].filter(Boolean).join(' · ')
export const shortRow = (row: Row) =>
  (!isSong(row) && pieceOf(row)) || artistsLabel(row) || row.year
