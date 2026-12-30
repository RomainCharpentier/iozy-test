import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import styles from '@/components/editor/ExtractRangePicker.module.scss'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowLeft, ArrowLeftToLine, ArrowRightToLine, Check, Pause, Play } from 'lucide-react'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'
import { formatTimecode, parseTimecode } from '@/utils/timecode'
import { hideCaptions } from '@/utils/youtube'
import { TIMING } from '@/services/gameService'
import { endOf } from '@/components/editor/extractDraft'

export interface ExtractRange {
  startText: string
  /** Vide : jusqu'à la fin de la vidéo */
  endText: string
  /** Lue par le lecteur, à enregistrer avec la question */
  duration?: number
}

interface ExtractRangePickerProps {
  videoId: string
  title: string
  subtitle?: string
  range: ExtractRange
  onKeep: (range: ExtractRange) => void
  onCancel: () => void
}

const POLL_MS = 250
const TICKS = 7
/** `YT.PlayerState.PLAYING` */
const PLAYING = 1

/**
 * Choisir l'extrait en regardant la vidéo : la frise montre la plage retenue, ses deux poignées
 * se tirent (ou aux flèches), « Début ici » / « Fin ici » prennent la position du lecteur. Rien
 * ne change dans la fiche avant « Garder cet extrait ».
 */
export default function ExtractRangePicker({
  videoId,
  title,
  subtitle,
  range,
  onKeep,
  onCancel,
}: ExtractRangePickerProps) {
  const { isReady: apiReady, error: apiError } = useYouTubeAPI()
  const containerRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YT.Player | null>(null)
  const [playerReady, setPlayerReady] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(range.duration ?? 0)
  const [playing, setPlaying] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [startText, setStartText] = useState(range.startText)
  const [endText, setEndText] = useState(range.endText)

  const parsedStart = parseTimecode(startText)
  const start = parsedStart ?? 0
  const chosenEnd = endOf({ startText, endText })
  const end = chosenEnd ?? duration
  const length = Math.round(end - start)

  // Lu par la boucle de suivi sans la relancer à chaque frappe
  const previewEndRef = useRef<number | null>(null)
  previewEndRef.current = previewing && end > start ? end : null

  useEffect(() => {
    const container = containerRef.current
    if (!apiReady || !window.YT || !container) return
    setPlayerReady(false)
    // L'API remplace l'élément qu'on lui donne par son iframe : un nœud hors de React
    const mount = document.createElement('div')
    container.appendChild(mount)
    const player = new window.YT.Player(mount as unknown as string, {
      videoId,
      width: '100%',
      height: '100%',
      playerVars: { controls: 1, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3 },
      events: {
        onReady: () => {
          playerRef.current = player
          setPlayerReady(true)
        },
        onApiChange: ({ target }) => hideCaptions(target),
        onStateChange: ({ target }) => hideCaptions(target),
      },
    })
    return () => {
      playerRef.current = null
      player.destroy?.()
      container.replaceChildren()
    }
  }, [apiReady, videoId])

  // Suivi de la position (et arrêt de l'écoute de l'extrait à sa fin)
  useEffect(() => {
    if (!playerReady) return
    const timer = window.setInterval(() => {
      const player = playerRef.current
      if (!player?.getCurrentTime) return
      const current = player.getCurrentTime() || 0
      setPosition(current)
      setPlaying(player.getPlayerState?.() === PLAYING)
      const total = player.getDuration?.() || 0
      if (total > 0) setDuration(Math.round(total))
      const stopAt = previewEndRef.current
      if (stopAt !== null && current >= stopAt) {
        player.pauseVideo()
        setPreviewing(false)
      }
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [playerReady])

  const seek = (seconds: number) => {
    const at = Math.max(0, duration ? Math.min(duration, seconds) : seconds)
    playerRef.current?.seekTo(at, true)
    setPosition(at)
  }

  const setStart = (seconds: number) => {
    const at = Math.max(0, Math.round(seconds))
    setStartText(formatTimecode(at))
    // Une fin désormais avant le début ne vaut plus rien : on la retire
    if (chosenEnd && chosenEnd <= at) setEndText('')
  }

  const setEnd = (seconds: number) => {
    const at = Math.round(seconds)
    if (at <= start) return
    // Tout au bout de la vidéo : pas de fin choisie
    setEndText(duration && at >= duration ? '' : formatTimecode(at))
  }

  const toggle = () => {
    const player = playerRef.current
    if (!player) return
    setPreviewing(false)
    if (playing) player.pauseVideo()
    else player.playVideo()
  }

  const listen = () => {
    seek(start)
    playerRef.current?.playVideo()
    setPreviewing(true)
  }

  const secondsAt = (clientX: number) => {
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect || !duration) return null
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * duration
  }

  const percent = (seconds: number) =>
    duration > 0 ? `${Math.min(100, Math.max(0, (seconds / duration) * 100))}%` : '0%'

  const handle = (edge: 'start' | 'end') => {
    const value = edge === 'start' ? start : end
    const move = (seconds: number) =>
      edge === 'start' ? setStart(Math.min(seconds, end - 1)) : setEnd(Math.max(seconds, start + 1))
    return {
      type: 'button' as const,
      role: 'slider',
      disabled: !duration,
      className: styles.handle,
      style: { left: percent(value) },
      'aria-label': edge === 'start' ? 'Début de l’extrait' : 'Fin de l’extrait',
      'aria-valuemin': 0,
      'aria-valuemax': duration,
      'aria-valuenow': value,
      'aria-valuetext': formatTimecode(value),
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) =>
        e.currentTarget.setPointerCapture(e.pointerId),
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        const seconds = secondsAt(e.clientX)
        if (seconds !== null) move(seconds)
      },
      onKeyDown: (e: KeyboardEvent) => {
        const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
        const page = { PageDown: -5, PageUp: 5 }[e.key]
        const by = step ?? page
        if (!by) return
        e.preventDefault()
        move(value + by)
      },
    }
  }

  const startInvalid = parsedStart === null
  const endInvalid = chosenEnd === null

  return (
    <section
      className={`${editor.panel} ${editor.screen} ${styles.picker}`}
      aria-label="Choisir l’extrait"
    >
      <header className={styles.header}>
        <button
          type="button"
          className={editor.iconButton}
          onClick={onCancel}
          aria-label="Revenir à la fiche"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className={styles.title}>
          <h1 className={editor.title}>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary} ${styles.cancel}`}
          onClick={onCancel}
        >
          Annuler
        </button>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary}`}
          disabled={startInvalid || endInvalid}
          onClick={() => onKeep({ startText, endText, duration: duration || undefined })}
        >
          <Check size={18} aria-hidden="true" />
          Garder cet extrait
        </button>
      </header>

      <div className={styles.frame}>
        <div ref={containerRef} className={styles.mount} />
        {apiError && <p className={styles.error}>Le lecteur YouTube ne s’est pas chargé.</p>}
      </div>

      <div className={styles.timeline}>
        <div
          ref={railRef}
          className={styles.rail}
          onClick={(e) => {
            const seconds = secondsAt(e.clientX)
            // Une poignée relâchée ne déplace pas la lecture
            if (seconds !== null && !(e.target as Element).closest('button')) seek(seconds)
          }}
        >
          <span
            className={styles.range}
            style={{ left: percent(start), right: `calc(100% - ${percent(end)})` }}
          />
          <span className={styles.cursor} style={{ left: percent(position) }} />
          <button {...handle('start')}>
            <b>{formatTimecode(start)}</b>
          </button>
          <button {...handle('end')}>
            <b>{formatTimecode(end)}</b>
          </button>
        </div>
        <div className={styles.ticks} aria-hidden="true">
          {duration > 0 &&
            Array.from({ length: TICKS }, (_, i) => (
              <small key={i}>{formatTimecode(Math.round((duration * i) / (TICKS - 1)))}</small>
            ))}
        </div>
      </div>

      <div className={styles.controls}>
        <div className={styles.edge}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => setStart(position)}
            disabled={!playerReady}
          >
            <ArrowLeftToLine size={18} aria-hidden="true" />
            Début ici
          </button>
          <input
            type="text"
            inputMode="numeric"
            className={`${editor.input} ${styles.time}`}
            value={startText}
            onChange={(e) => setStartText(e.target.value)}
            aria-label="Début, en minutes et secondes"
            aria-invalid={startInvalid}
          />
        </div>

        <div className={styles.transport}>
          {[-5, -1].map((by) => (
            <button
              key={by}
              type="button"
              className={editor.chip}
              onClick={() => seek(position + by)}
              disabled={!playerReady}
            >
              −{-by} s
            </button>
          ))}
          <button
            type="button"
            className={styles.play}
            onClick={toggle}
            disabled={!playerReady}
            aria-label={playing ? 'Pause' : 'Lecture'}
          >
            {playing ? (
              <Pause size={22} fill="currentColor" aria-hidden="true" />
            ) : (
              <Play size={22} fill="currentColor" aria-hidden="true" />
            )}
          </button>
          <strong className={styles.position}>{formatTimecode(position)}</strong>
          {[1, 5].map((by) => (
            <button
              key={by}
              type="button"
              className={editor.chip}
              onClick={() => seek(position + by)}
              disabled={!playerReady}
            >
              +{by} s
            </button>
          ))}
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary} ${editor.white}`}
            onClick={listen}
            disabled={!playerReady}
          >
            <Play size={18} fill="currentColor" aria-hidden="true" />
            Écouter l’extrait
          </button>
        </div>

        <div className={styles.edge}>
          {length > 0 && (
            <span
              className={`${styles.length} ${length < TIMING.DEFAULT_TIME_LIMIT ? styles.short : ''}`}
              title={
                length < TIMING.DEFAULT_TIME_LIMIT
                  ? `Plus court qu’une manche (${TIMING.DEFAULT_TIME_LIMIT} s)`
                  : undefined
              }
            >
              {length} s
            </span>
          )}
          <input
            type="text"
            inputMode="numeric"
            className={`${editor.input} ${styles.time}`}
            value={endText}
            placeholder={duration ? formatTimecode(duration) : 'Fin'}
            onChange={(e) => setEndText(e.target.value)}
            aria-label="Fin, en minutes et secondes"
            aria-invalid={endInvalid}
          />
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => setEnd(position)}
            disabled={!playerReady || Math.round(position) <= start}
          >
            <ArrowRightToLine size={18} aria-hidden="true" />
            Fin ici
          </button>
        </div>
      </div>
    </section>
  )
}
