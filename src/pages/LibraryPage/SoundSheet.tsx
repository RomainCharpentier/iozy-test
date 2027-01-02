import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { useEffect, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import {
  Check,
  ClockAlert,
  Flag,
  Pause,
  Play,
  Scissors,
  Search,
  Trash2,
  Unlink,
  User,
  X,
} from 'lucide-react'
import AnswerSuggestions from '@/components/editor/AnswerSuggestions'
import ExtractForm, { partOf, type FieldMark, type FormPart } from '@/components/editor/ExtractForm'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import VideoLinkField from '@/components/editor/VideoLinkField'
import { useUnsavedGuard } from '@/components/editor/useUnsavedGuard'
import {
  blanksOf,
  draftError,
  draftOf,
  fillEmpty,
  isSwapped,
  kindOf,
  pickSuggestion,
  rangeLabel,
  subtitleOf,
  videoIdOf,
  watchUrlOf,
  withTheme,
  withVideo,
  withVideoYear,
  type ExtractDraft,
  type Gap,
} from '@/components/editor/extractDraft'
import {
  artistsLabel,
  rowOfDraft,
  tooLong,
  twinsOf,
  withBankTitle,
  type ListId,
  type Row,
} from '@/lib/bank/rows'
import { numberedTypeOf } from '@/lib/questionFields'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { useStable } from '@/hooks/useStable'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { Progress, isSameSound, type SoundPlayer } from '@/pages/LibraryPage/player'
import { Screen, WindowBody } from '@/pages/LibraryPage/SoundWindow'
import Twins from '@/pages/LibraryPage/Twins'
import { VIDEO_MISSING, unsaved } from '@/pages/LibraryPage/useLibrary'
import { describeLinkIssue } from '@/services/extractService'
import type { AnswerSuggestion } from '@/services/suggestionService'
import type { Category, CategoryInfo, Question } from '@/types'
import { formatTimecode } from '@/utils/timecode'
import { getYouTubeInfo, getYouTubeMetadata, looksStill } from '@/utils/youtube'

/** Le temps de finir un geste (curseur, puce) avant d'enregistrer */
const SAVE_MS = 600
const TABS = [
  ['answer', 'Réponse'],
  ['extract', 'Extrait'],
  ['details', 'Détails'],
] as const

/** Le champ de la fiche que dit un signalement : le son, c'est sa vidéo */
const faultKeys = (row: Row) =>
  Object.keys(row.issue?.faults ?? {}).map((key) => (key === 'sound' ? 'video' : key))

/** Les corrections écrites en partie, posées comme des suggestions ; null s'il n'y en a pas */
function withFixes(draft: ExtractDraft, faults: Record<string, string> = {}): ExtractDraft | null {
  const {
    answer,
    sound: _sound,
    ...fields
  } = Object.fromEntries(Object.entries(faults).filter(([, value]) => value))
  if (!answer && Object.keys(fields).length === 0) return null
  return { ...draft, answer: answer ?? draft.answer, fields: { ...draft.fields, ...fields } }
}

/** Où commencer : le champ demandé, un lien mort, ce qui est signalé, puis ce qui manque */
const firstKey = (row: Row, list: ListId | null, asked?: Gap) =>
  asked ??
  (row.issue?.status === 'dead' || (list === 'review' && !row.issue)
    ? 'video'
    : (faultKeys(row)[0] ?? row.gaps[0]))
const viewOf = (key?: string): { part: FormPart; key?: string } => ({
  part: key ? partOf(key) : 'answer',
  key,
})

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const isTyping = (root: HTMLElement | null) => {
  const field = document.activeElement
  return !!root?.contains(field) && !!field?.matches('input[type="text"], input[type="url"]')
}

/** Ce que les suggestions ont ajouté à la saisie */
function newKeys(draft: ExtractDraft, filled: ExtractDraft | null): string[] {
  if (!filled) return []
  const keys = (['answer', 'aliases', 'hint'] as const).filter(
    (key) => !same(draft[key], filled[key])
  )
  const fields = Object.keys(filled.fields).filter(
    (key) => draft.fields[key] !== filled.fields[key]
  )
  return [
    ...keys,
    ...fields,
    ...(same(draft.categories, filled.categories) ? [] : ['theme']),
    ...(same(draft.tags, filled.tags) ? [] : ['epoch']),
  ]
}

export interface SheetHandle {
  /** Enregistre la saisie, sans les suggestions, et laisse partir ; faux si elle ne va pas */
  leave: () => boolean
  /** La saisie, suggestions comprises */
  draft: () => ExtractDraft
  /** Le thème qu'on vient de créer */
  setTheme: (id: Category) => void
}

interface SoundSheetProps {
  ref: Ref<SheetHandle>
  row: Row
  /** Ce qui est enregistré, ou la saisie en cours d'un son pas encore ajouté */
  base: ExtractDraft
  /** L'extrait de la banque */
  question?: Question
  url: string
  bank: Question[]
  infos: CategoryInfo[]
  /** Les sons du jeu : la vidéo d'un nouveau lien y est peut-être */
  rows: Row[]
  player: SoundPlayer
  onNext?: () => void
  /** Une liste à traiter : la fiche mène à la suivante */
  list: ListId | null
  /** Le champ où commencer ; un nouvel objet y ramène */
  start: { focus?: Gap }
  onSave: (draft: ExtractDraft) => Promise<Question>
  /** Un son pas encore ajouté : sa saisie se retient à chaque frappe */
  onDraft: (draft: ExtractDraft) => void
  onAddTheme: () => void
  onPlay: (row: Row) => void
  onClose: () => void
  onRemove: () => void
  onClear: () => void
  onAccept: () => void
  onRefuse: () => void
}

/** Chercher une autre vidéo sur YouTube */
const SearchLink = ({ words }: { words: (string | undefined)[] }) => (
  <a
    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
      words.filter(Boolean).join(' ')
    )}`}
    target="_blank"
    rel="noreferrer"
  >
    <Search size={16} aria-hidden="true" />
    YouTube
  </a>
)

/** La fiche d'un son, dans `SoundWindow`. À recréer (`key`) par son. */
export default function SoundSheet({
  ref,
  row,
  base,
  question,
  url,
  bank,
  infos,
  rows,
  player,
  onNext,
  list,
  start,
  onSave,
  onDraft,
  onAddTheme,
  onPlay,
  onClose,
  onRemove,
  onClear,
  onAccept,
  onRefuse,
}: SoundSheetProps) {
  const fieldsRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState(() => unsaved.get(row.id) ?? base)
  /** La même, avec ce qui est suggéré et pas encore retenu */
  const [filled, setFilled] = useState(() => withFixes(draft, row.issue?.faults))
  const [saved, setSaved] = useState(base)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)
  const returnFocus = useReturnFocus()
  const [view, setView] = useState(() => viewOf(firstKey(row, list, start.focus)))
  const [video, setVideo] = useState<{ url: string; title: string | null } | null>(null)
  const shown = filled ?? draft
  const suggested = newKeys(draft, filled)
  const dirty = !!question && !same(draft, saved)

  const change = (patch: Partial<ExtractDraft>) => {
    // Un champ suggéré qu'on n'a pas touché reste une suggestion
    const fields = patch.fields && { ...draft.fields }
    for (const [key, value] of Object.entries(patch.fields ?? {})) {
      if (fields && shown.fields[key] !== value) fields[key] = value
    }
    for (const key of Object.keys(shown.fields)) {
      if (fields && patch.fields && !(key in patch.fields)) delete fields[key]
    }
    const next = { ...draft, ...patch, ...(fields ? { fields } : {}) }
    setDraft(next)
    setFilled((all) => all && { ...all, ...patch })
    if (!question) onDraft(next)
  }

  /* ---- Enregistrer : au champ quitté, ou juste après un clic ---- */

  const write = useStable((next: ExtractDraft): boolean => {
    if (!question || same(next, saved)) return true
    const wrong =
      draftError(next) ??
      (isSwapped(next, question) && !videoIdOf(next.mediaUrl) ? 'Lien YouTube invalide.' : null)
    if (wrong) {
      toast.error(wrong, { id: 'sheet' })
      return false
    }
    const before = saved
    setSaved(next)
    setSaving(true)
    onSave(next)
      .then(
        (done) => {
          unsaved.delete(row.id)
          // Le serveur a pu compléter (indice, époque) ; une frappe entre-temps reste
          const clean = draftOf(done)
          setDraft((current) => (same(current, next) ? clean : current))
          setSaved((current) => (same(current, next) ? clean : current))
        },
        () => {
          unsaved.set(row.id, next)
          setSaved((current) => (same(current, next) ? before : current))
        }
      )
      .finally(() => setSaving(false))
    return true
  })
  const commit = useStable(() => write(draft))
  /** Retient les suggestions avec la saisie */
  const keep = useStable((next: ExtractDraft) => {
    setDraft(next)
    setFilled(null)
    return write(next)
  })

  const draftText = JSON.stringify(draft)
  useEffect(() => {
    if (!question || isTyping(fieldsRef.current)) return
    const timer = window.setTimeout(commit, SAVE_MS)
    return () => window.clearTimeout(timer)
  }, [draftText])

  /** « C'est bon » a déjà tout enregistré */
  const doneRef = useRef(false)
  useImperativeHandle(ref, () => ({
    leave: () => doneRef.current || commit(),
    draft: () => shown,
    setTheme: (id) => change({ categories: [id] }),
  }))

  const { dialog } = useUnsavedGuard(dirty && !saving, () => setDraft(saved))

  /* ---- La vidéo ---- */

  const videoId = question ? videoIdOf(draft.mediaUrl) : row.video
  const swapped = !!question && isSwapped(draft, question)
  const mediaUrl = swapped ? (videoId ? watchUrlOf(videoId) : '') : url
  /** Ce qu'on écoute ici : la vidéo d'un nouveau lien, avant même de l'enregistrer */
  const playable = swapped && videoId ? { ...row, ...rowOfDraft(draft, videoId) } : row
  useEffect(() => {
    if (!player.now || player.now.video === videoId) return
    if (videoId && player.on) player.play([playable])
    else player.stop()
  }, [videoId])

  /** Ce que YouTube sait de la vidéo, dans les champs encore vides */
  const readInfo = useStable(
    (id: string, title: string | null, info: Awaited<ReturnType<typeof getYouTubeInfo>>) => {
      if (videoIdOf(draft.mediaUrl) !== id && question) return
      const { videoYear = info.videoYear } = draft
      const next = withVideoYear(
        {
          ...draft,
          duration: draft.duration ?? info.duration,
          loudness: draft.loudness ?? info.loudness,
          still: draft.still || looksStill(title ?? ''),
          videoYear,
        },
        kindOf(draft.categories, infos)
      )
      setDraft(next)
      setFilled((all) => all && { ...all, duration: next.duration, loudness: next.loudness })
      if (!question) onDraft(next)
    }
  )
  useEffect(() => {
    if (!mediaUrl || !videoId) return
    let cancelled = false
    void (async () => {
      const title = row.videoTitle
        ? row.videoTitle
        : ((await getYouTubeMetadata(mediaUrl).catch(() => null))?.title ?? null)
      if (cancelled) return
      setVideo({ url: mediaUrl, title })
      // Un son de la banque a déjà ses mesures ; un nouveau, ou une autre vidéo, pas encore
      if ((question && !swapped) || draft.loudness !== undefined) return
      const info = await getYouTubeInfo(mediaUrl)
      if (!cancelled) readInfo(videoId, title, info)
    })()
    return () => {
      cancelled = true
    }
  }, [mediaUrl])
  const known = video?.url === mediaUrl ? video : null

  useEffect(() => setView(viewOf(firstKey(row, list, start.focus))), [start])
  useEffect(() => {
    const field =
      view.key &&
      fieldsRef.current?.querySelector<HTMLElement>(`[data-key="${view.key}"] :is(input, select)`)
    const root = fieldsRef.current?.closest<HTMLElement>('[role="dialog"]')
    if (field) field.focus()
    else if (!root?.contains(document.activeElement)) root?.focus()
  }, [view])

  /* ---- Dessin ---- */

  const issue = swapped ? undefined : row.issue
  const isDead = issue?.status === 'dead'
  const marks: Record<string, FieldMark> = {
    ...Object.fromEntries(row.gaps.map((key) => [key, 'gap' as const])),
    ...(isDead ? { video: 'gap' as const } : {}),
    ...(swapped ? {} : Object.fromEntries(faultKeys(row).map((key) => [key, 'gap' as const]))),
    ...Object.fromEntries(suggested.map((key) => [key, 'new' as const])),
  }
  // Suggestions comprises : « C'est bon » les ajoute telles quelles
  const sought = { ...row, ...rowOfDraft(shown, row.video) }
  const twins = row.src ? twinsOf(sought, rows, infos) : []
  const long = tooLong(sought)
  const heard = [playable, ...twins].find((one) => isSameSound(one, player.now))
  const suggest = (fill: typeof fillEmpty) => (suggestion: AnswerSuggestion) =>
    setFilled((all) => {
      const from = withTheme(all ?? draft, suggestion)
      // Une réponse déjà là garde son titre
      const typed = fill === fillEmpty && from.answer.trim()
      const named = typed ? suggestion : withBankTitle(suggestion, from.categories, rows, infos)
      return fill(from, named, kindOf(from.categories, infos))
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (row.src) return onAccept()
    // Parmi les sons à vérifier, « C'est bon » le garde tel quel
    if (!keep(list === 'review' && long ? { ...shown, checked: true } : shown)) {
      return setView(viewOf(draftError(shown) ? blanksOf(shown, infos)[0] : 'video'))
    }
    doneRef.current = true
    if (issue && !isDead) onClear()
    else if (list && onNext) onNext()
    else onClose()
  }

  const removeLabel =
    row.src === 'proposal' ? 'Refuser' : row.src === 'import' ? 'Retirer' : 'Supprimer'
  const canSuggest = !!row.src || row.gaps.length > 0 || filled !== null
  const isHeard = heard !== undefined
  const isOn = isHeard && player.on
  return (
    <>
      {dialog}
      <Dialog.Root open={picking} onOpenChange={setPicking}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay}>
            <Dialog.Content className={styles.picker} aria-describedby={undefined} {...returnFocus}>
              <Dialog.Title className="iozy-sr-only">Choisir l’extrait</Dialog.Title>
              {videoId && (
                <ExtractRangePicker
                  videoId={videoId}
                  title={shown.answer || row.videoTitle || ''}
                  subtitle={subtitleOf(shown)}
                  range={shown}
                  onCancel={() => setPicking(false)}
                  onKeep={(range) => {
                    change(range)
                    setPicking(false)
                  }}
                />
              )}
            </Dialog.Content>
          </Dialog.Overlay>
        </Dialog.Portal>
      </Dialog.Root>
      <WindowBody
        title={row.src ? 'Ajouter' : 'Modifier'}
        why={
          issue && !isDead ? (
            <span title={describeLinkIssue(issue).detail}>
              <Flag size={16} aria-hidden="true" />
              {issueLabel(row)}
            </span>
          ) : (
            row.by && (
              <span>
                <User size={16} aria-hidden="true" />
                {row.by}
              </span>
            )
          )
        }
        theme={shown.categories[0]}
        onSubmit={submit}
        // Après le champ : une étiquette se range en le quittant
        onBlur={() => window.setTimeout(commit)}
        left={
          <>
            <Screen videoId={videoId} onPlay={() => onPlay(playable)} />
            <div className={styles.time}>
              <button
                type="button"
                className={editor.iconButton}
                onClick={isHeard ? player.toggle : () => onPlay(playable)}
                aria-label={isOn ? 'Pause' : 'Lecture'}
              >
                {isOn ? (
                  <Pause size={20} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={20} fill="currentColor" aria-hidden="true" />
                )}
              </button>
              <Progress player={player} idle={isHeard ? undefined : (shown.duration ?? 0)} />
            </div>
            {isDead && (
              <p className={styles.alert} title={describeLinkIssue(issue).detail}>
                <Unlink size={18} aria-hidden="true" />
                <span>{issueLabel(row)}</span>
                <SearchLink words={[row.title, row.song, artistsLabel(row)]} />
              </p>
            )}
            {long && !isDead && (
              <p className={styles.alert}>
                <ClockAlert size={18} aria-hidden="true" />
                <span>Erreur possible · {formatTimecode(long)}</span>
                <SearchLink words={[sought.title, numberedTypeOf(sought.themes), sought.number]} />
                <button
                  type="button"
                  className={editor.iconButton}
                  onClick={() => change({ checked: true })}
                  aria-label="Retirer l’étiquette"
                  title="Retirer l’étiquette"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </p>
            )}
            {row.src && known?.title === null && (
              <p className={styles.alert}>
                <Unlink size={18} aria-hidden="true" />
                <span>{VIDEO_MISSING}</span>
              </p>
            )}
            {row.videoTitle && <p className={styles.from}>{row.videoTitle}</p>}
            {row.src && <Twins row={sought} twins={twins} heard={heard} onPlay={onPlay} />}
          </>
        }
        right={
          <>
            <div
              role="tablist"
              className={styles.tabs}
              aria-label="Fiche"
              onKeyDown={radioGroupKeys}
            >
              {TABS.map(([part, label]) => {
                const inside = Object.keys(marks).filter((key) => partOf(key) === part)
                const on = view.part === part
                return (
                  <button
                    key={part}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    tabIndex={on ? 0 : -1}
                    data-mark={
                      inside.find((key) => marks[key] === 'gap') ? 'gap' : marks[inside[0]]
                    }
                    onClick={() => setView({ part })}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
            <div
              ref={fieldsRef}
              role="tabpanel"
              aria-label={TABS.find(([part]) => part === view.part)?.[1]}
              className={styles.fields}
            >
              <ExtractForm
                part={view.part}
                draft={shown}
                onChange={change}
                mediaUrl={mediaUrl}
                categories={infos}
                bank={bank}
                onAddTheme={onAddTheme}
                marks={marks}
              >
                {videoId && (
                  <button
                    type="button"
                    className={`${ds.btn} ${ds.btnSecondary}`}
                    onClick={() => {
                      player.stop()
                      setPicking(true)
                    }}
                    aria-label={`Choisir l’extrait : ${rangeLabel(shown)}`}
                  >
                    <Scissors size={18} aria-hidden="true" />
                    {rangeLabel(shown)}
                  </button>
                )}
              </ExtractForm>
              {view.part === 'extract' && question && (
                <VideoLinkField
                  value={shown.mediaUrl ?? ''}
                  onChange={(url) => change(withVideo(url, question, draft))}
                  error={swapped && known?.title === null ? VIDEO_MISSING : null}
                  twin={
                    swapped
                      ? rows.find((one) => one.video === videoId && one.id !== row.id)
                      : undefined
                  }
                  onHear={onPlay}
                  mark={marks.video}
                />
              )}
            </div>
          </>
        }
        foot={
          <>
            <button
              type="button"
              className={`${editor.iconButton} ${styles.remove}`}
              onClick={row.src ? onRefuse : onRemove}
              aria-label={removeLabel}
              title={removeLabel}
            >
              <Trash2 size={20} aria-hidden="true" />
            </button>
            {canSuggest && (
              <AnswerSuggestions
                title={known ? known.title || row.title : ''}
                categories={shown.categories}
                answer={shown.answer}
                onFill={suggest(fillEmpty)}
                onPick={suggest(pickSuggestion)}
              />
            )}
            <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`}>
              <Check size={18} strokeWidth={3} aria-hidden="true" />
              C’est bon
            </button>
          </>
        }
      />
    </>
  )
}

/** « Signalé par 3 joueurs », « Lien mort » */
export function issueLabel({ issue }: Row): string {
  if (!issue) return ''
  const { label, detail } = describeLinkIssue(issue)
  return issue.status === 'ok' ? `${label} ${detail}` : label
}
