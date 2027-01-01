import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { useEffect, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from 'react'
import { toast } from 'sonner'
import {
  ArrowDown,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  Pause,
  Play,
  Scissors,
  Search,
  SlidersHorizontal,
  Trash2,
  Unlink,
  User,
  X,
} from 'lucide-react'
import AnswerSuggestions from '@/components/editor/AnswerSuggestions'
import ExtractForm, { type FieldMark } from '@/components/editor/ExtractForm'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import { useUnsavedGuard } from '@/components/editor/useUnsavedGuard'
import {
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
  withVideo,
  withVideoYear,
  type ExtractDraft,
  type Gap,
} from '@/components/editor/extractDraft'
import { artistsLabel, isSong, pieceOf, type Row } from '@/lib/bank/rows'
import { useStable } from '@/hooks/useStable'
import { Progress, isSameSound, type SoundPlayer } from '@/pages/LibraryPage/player'
import { VIDEO_MISSING, sons, unsaved } from '@/pages/LibraryPage/useLibrary'
import { describeLinkIssue } from '@/services/extractService'
import type { AnswerSuggestion } from '@/services/suggestionService'
import type { CategoryInfo, Question } from '@/types'
import {
  getYouTubeInfo,
  getYouTubeMetadata,
  getYouTubeThumbnailUrl,
  looksStill,
} from '@/utils/youtube'

/** Le temps de finir un geste (curseur, puce) avant d'enregistrer */
const SAVE_MS = 600
const TWINS = 8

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
  return [...keys, ...fields, ...(same(draft.tags, filled.tags) ? [] : ['epoch'])]
}

export interface SheetHandle {
  /** Enregistre la saisie, sans les suggestions, et laisse partir ; faux si elle ne va pas */
  leave: () => boolean
  /** La saisie, suggestions comprises */
  draft: () => ExtractDraft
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
  twins: Row[]
  player: SoundPlayer
  /** « 3 / 40 » ; absent quand la ligne a quitté la liste */
  place?: string
  onPrev?: () => void
  onNext?: () => void
  /** Une liste à traiter : la fiche mène à la suivante */
  inList: boolean
  /** Le champ où commencer */
  focus?: Gap
  /** « Suggérer » enfoncé : la fiche se remplit toute seule */
  auto: boolean
  onAuto?: (auto: boolean) => void
  onSave: (draft: ExtractDraft) => Promise<Question>
  /** Un son pas encore ajouté : sa saisie se retient à chaque frappe */
  onDraft: (draft: ExtractDraft) => void
  onPlay: (row: Row) => void
  onClose: () => void
  onRemove: () => void
  onClear: () => void
  onAccept: () => void
  onRefuse: () => void
}

/** La fiche d'un son, à côté de la liste. À recréer (`key`) par son. */
export default function SoundSheet({
  ref,
  row,
  base,
  question,
  url,
  bank,
  infos,
  twins,
  player,
  place,
  onPrev,
  onNext,
  inList,
  focus,
  auto,
  onAuto,
  onSave,
  onDraft,
  onPlay,
  onClose,
  onRemove,
  onClear,
  onAccept,
  onRefuse,
}: SoundSheetProps) {
  const rootRef = useRef<HTMLElement>(null)
  const [draft, setDraft] = useState(() => unsaved.get(row.id) ?? base)
  /** La même, avec ce qui est suggéré et pas encore retenu */
  const [filled, setFilled] = useState<ExtractDraft | null>(null)
  const [saved, setSaved] = useState(base)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)
  const [more, setMore] = useState(false)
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
  const keep = useStable(() => {
    setDraft(shown)
    setFilled(null)
    return write(shown)
  })

  const draftText = JSON.stringify(draft)
  useEffect(() => {
    if (!question || isTyping(rootRef.current)) return
    const timer = window.setTimeout(commit, SAVE_MS)
    return () => window.clearTimeout(timer)
  }, [draftText])

  /** « Suivant » a déjà tout enregistré */
  const doneRef = useRef(false)
  useImperativeHandle(ref, () => ({
    leave: () => doneRef.current || commit(),
    draft: () => shown,
  }))

  const { dialog } = useUnsavedGuard(dirty && !saving, () => setDraft(saved))

  /* ---- La vidéo ---- */

  const videoId = question ? videoIdOf(draft.mediaUrl) : row.video
  const swapped = !!question && isSwapped(draft, question)
  const mediaUrl = swapped ? (videoId ? watchUrlOf(videoId) : '') : url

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

  useEffect(() => {
    const root = rootRef.current
    const field =
      focus && root?.querySelector<HTMLElement>(`[data-key="${focus}"] :is(input, select)`)
    ;(field || root)?.focus({ preventScroll: !field })
  }, [focus])

  /* ---- Dessin ---- */

  const issue = swapped ? undefined : row.issue
  const isDead = issue?.status === 'dead'
  const marks: Record<string, FieldMark> = {
    ...Object.fromEntries(row.gaps.map((key) => [key, 'gap' as const])),
    ...(isDead ? { video: 'gap' as const } : {}),
    ...Object.fromEntries(suggested.map((key) => [key, 'new' as const])),
  }
  const heard = [row, ...twins].find((one) => isSameSound(one, player.now))
  const suggest = (fill: typeof fillEmpty) => (suggestion: AnswerSuggestion) =>
    setFilled((all) => {
      const from = all ?? draft
      return fill(from, suggestion, kindOf(from.categories, infos))
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (row.src) return onAccept()
    if (!keep() || !inList || issue) return
    doneRef.current = true
    ;(onNext ?? onClose)()
  }

  const primary = `${ds.btn} ${ds.btnPrimary}`
  return (
    <aside
      ref={rootRef}
      className={styles.sheet}
      aria-label={`Fiche, ${row.title || row.videoTitle || 'sans réponse'}`}
      data-testid="sheet"
      tabIndex={-1}
    >
      {dialog}
      {picking && videoId && (
        <div className={styles.picker}>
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
        </div>
      )}
      <div className={styles.sheetBar}>
        <button type="button" disabled={!onPrev} onClick={onPrev} aria-label="Son précédent">
          <ChevronUp size={20} aria-hidden="true" />
        </button>
        <button type="button" disabled={!onNext} onClick={onNext} aria-label="Son suivant">
          <ChevronDown size={20} aria-hidden="true" />
        </button>
        <small>{place}</small>
        <button type="button" onClick={onClose} aria-label="Fermer">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {/* Hors de la zone qui défile : la vidéo de la page vient s'y poser */}
      <button
        type="button"
        className={styles.screen}
        onClick={() => onPlay(row)}
        aria-label="Écouter l’extrait"
      >
        {videoId && <img src={getYouTubeThumbnailUrl(videoId)} alt="" />}
        <i>
          <Play size={28} fill="currentColor" aria-hidden="true" />
        </i>
      </button>

      <form
        className={styles.sheetForm}
        onSubmit={submit}
        // Après le champ : une étiquette se range en le quittant
        onBlur={() => window.setTimeout(commit)}
      >
        <div className={styles.sheetScroll}>
          {heard && (
            <div className={styles.sheetPlayer}>
              <button
                type="button"
                className={editor.iconButton}
                onClick={player.toggle}
                aria-label={player.on ? 'Pause' : 'Lecture'}
              >
                {player.on ? (
                  <Pause size={20} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={20} fill="currentColor" aria-hidden="true" />
                )}
              </button>
              <Progress player={player} />
            </div>
          )}
          {issue && (
            <p className={styles.alert} title={describeLinkIssue(issue).detail}>
              {issue.status === 'ok' ? (
                <Flag size={18} aria-hidden="true" />
              ) : (
                <Unlink size={18} aria-hidden="true" />
              )}
              <span>{issueLabel(row)}</span>
              {isDead && (
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                    [row.title, row.song, artistsLabel(row)].filter(Boolean).join(' ')
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Search size={16} aria-hidden="true" />
                  YouTube
                </a>
              )}
            </p>
          )}
          {row.by && (
            <p className={styles.from}>
              <User size={18} aria-hidden="true" />
              <b>{row.by}</b>
            </p>
          )}
          {row.videoTitle && <p className={styles.from}>{row.videoTitle}</p>}
          {row.src && known?.title === null && (
            <p className={styles.alert}>
              <Unlink size={18} aria-hidden="true" />
              <span>{VIDEO_MISSING}</span>
            </p>
          )}
          {twins.length > 0 && (
            <div className={styles.twins}>
              <b>{twinsLabel(row, twins)}</b>
              <div>
                {twins.slice(0, TWINS).map((twin) => (
                  <button
                    key={twin.id}
                    type="button"
                    onClick={() => onPlay(twin)}
                    aria-pressed={heard === twin}
                    aria-label={`Écouter ${twin.title} ${pieceOf(twin)}`}
                    title={pieceOf(twin) || artistsLabel(twin) || twin.title}
                  >
                    <img src={getYouTubeThumbnailUrl(twin.video)} alt="" />
                  </button>
                ))}
              </div>
            </div>
          )}
          <AnswerSuggestions
            title={known ? known.title || row.title : ''}
            categories={shown.categories}
            answer={shown.answer}
            auto={auto}
            onAuto={onAuto}
            onFill={suggest(fillEmpty)}
            onPick={suggest(pickSuggestion)}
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
            <button
              type="button"
              className={editor.iconButton}
              aria-expanded={more}
              aria-label="Volume et vidéo"
              title="Volume et vidéo"
              onClick={() => setMore(!more)}
            >
              <SlidersHorizontal size={19} aria-hidden="true" />
            </button>
          </AnswerSuggestions>
          <ExtractForm
            draft={shown}
            onChange={(patch) =>
              change(
                patch.mediaUrl !== undefined && question
                  ? withVideo(patch.mediaUrl, question, draft)
                  : patch
              )
            }
            mediaUrl={mediaUrl}
            videoError={swapped && known?.title === null ? VIDEO_MISSING : null}
            categories={infos}
            bank={bank}
            more={more}
            marks={marks}
          />
        </div>

        <div className={styles.sheetActions}>
          {row.src ? (
            <>
              <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={onRefuse}>
                {row.src === 'proposal' ? 'Refuser' : 'Retirer'}
              </button>
              <button type="button" className={primary} onClick={onAccept}>
                <Check size={18} strokeWidth={3} aria-hidden="true" />
                Ajouter
              </button>
            </>
          ) : (
            <>
              <button type="button" className={styles.remove} onClick={onRemove}>
                <Trash2 size={18} aria-hidden="true" />
                Supprimer
              </button>
              {issue && !isDead ? (
                <button type="button" className={primary} onClick={onClear}>
                  <Check size={18} strokeWidth={3} aria-hidden="true" />
                  C’est bon
                </button>
              ) : inList && !issue ? (
                <button type="submit" className={primary}>
                  {onNext ? 'Suivant' : 'Terminer'}
                  {onNext ? (
                    <ArrowDown size={18} aria-hidden="true" />
                  ) : (
                    <Check size={18} strokeWidth={3} aria-hidden="true" />
                  )}
                </button>
              ) : suggested.length > 0 ? (
                <button type="submit" className={primary}>
                  <Check size={18} strokeWidth={3} aria-hidden="true" />
                  Enregistrer
                </button>
              ) : null}
            </>
          )}
        </div>
      </form>
    </aside>
  )
}

/** « Signalé par 3 joueurs », « Lien mort » */
export function issueLabel({ issue }: Row): string {
  if (!issue) return ''
  const { label, detail } = describeLinkIssue(issue)
  return issue.status === 'ok' ? `${label} ${detail}` : label
}

export const twinsLabel = (row: Row, twins: Row[]) =>
  isSong(row) || twins.some((twin) => twin.video === row.video)
    ? 'Déjà dans la banque'
    : `${sons(twins.length)} dans la banque`
