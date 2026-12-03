import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/components/editor/ExtractRangePicker.module.scss'
import { useEffect, useRef, useState } from 'react'
import { Flag, Play, Square, StepForward } from 'lucide-react'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'
import { formatTimecode, parseTimecode } from '@/utils/timecode'
import { TIMING } from '@/services/gameService'

interface ExtractRangePickerProps {
  /** Identifiant de la vidéo YouTube */
  videoId: string
  /** Début de l'extrait tel que saisi (« m:ss » ou secondes) */
  startText: string
  /** Fin de l'extrait telle que saisie ; vide = jusqu'à la fin de la vidéo */
  endText: string
  onStartChange: (text: string) => void
  onEndChange: (text: string) => void
  /** Durée de la vidéo, lue par le lecteur (à enregistrer avec la question) */
  onDuration?: (seconds: number) => void
}

const POLL_MS = 250

/**
 * Lecteur YouTube de l'éditeur, pour choisir l'extrait en regardant la vidéo :
 * « Début ici » / « Fin ici » prennent la position du lecteur, la barre montre la
 * plage retenue (un clic y déplace la lecture) et « Écouter l'extrait » la joue du
 * début à la fin. Les champs texte restent la source : le lecteur ne fait que les remplir.
 */
export default function ExtractRangePicker({
  videoId,
  startText,
  endText,
  onStartChange,
  onEndChange,
  onDuration,
}: ExtractRangePickerProps) {
  const { isReady: apiReady, error: apiError } = useYouTubeAPI()
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YT.Player | null>(null)
  const [playerReady, setPlayerReady] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [previewing, setPreviewing] = useState(false)

  const start = parseTimecode(startText) ?? 0
  const parsedEnd = endText.trim() ? parseTimecode(endText) : null
  const end = parsedEnd !== null && parsedEnd > start ? parsedEnd : duration || null

  // Lu par la boucle de suivi sans la relancer à chaque frappe
  const previewEndRef = useRef<number | null>(null)
  previewEndRef.current = previewing ? end : null
  const onDurationRef = useRef(onDuration)
  onDurationRef.current = onDuration
  const durationRef = useRef(0)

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
      const total = player.getDuration?.() || 0
      if (total > 0 && total !== durationRef.current) {
        durationRef.current = total
        setDuration(total)
        onDurationRef.current?.(Math.round(total))
      }
      const stopAt = previewEndRef.current
      if (stopAt !== null && current >= stopAt) {
        player.pauseVideo()
        setPreviewing(false)
      }
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [playerReady])

  const seek = (seconds: number) => {
    playerRef.current?.seekTo(seconds, true)
    setPosition(seconds)
  }

  const markStart = () => {
    const at = Math.round(position)
    onStartChange(formatTimecode(at))
    // Une fin désormais avant le début ne vaut plus rien : on la retire
    if (parsedEnd !== null && parsedEnd <= at) onEndChange('')
  }

  const markEnd = () => {
    const at = Math.round(position)
    if (at <= start) return
    onEndChange(formatTimecode(at))
  }

  const togglePreview = () => {
    const player = playerRef.current
    if (!player) return
    if (previewing) {
      player.pauseVideo()
      setPreviewing(false)
      return
    }
    seek(start)
    player.playVideo()
    setPreviewing(true)
  }

  const percent = (seconds: number) =>
    duration > 0 ? `${Math.min(100, Math.max(0, (seconds / duration) * 100))}%` : '0%'
  const rangeEnd = end ?? duration
  const extractLength = rangeEnd > start ? Math.round(rangeEnd - start) : 0

  return (
    <div className={styles.picker}>
      <div className={styles.playerFrame}>
        <div ref={containerRef} className={styles.playerMount} />
        {apiError && <p className={styles.playerError}>Le lecteur YouTube ne s’est pas chargé.</p>}
      </div>

      <div
        className={styles.track}
        onClick={(event) => {
          if (!duration) return
          const rect = event.currentTarget.getBoundingClientRect()
          seek(((event.clientX - rect.left) / rect.width) * duration)
        }}
        aria-hidden="true"
      >
        <div
          className={styles.range}
          style={{ left: percent(start), width: `calc(${percent(rangeEnd)} - ${percent(start)})` }}
        />
        <div className={styles.cursor} style={{ left: percent(position) }} />
      </div>

      <div className={styles.controls}>
        <span className={styles.position} aria-live="off">
          {formatTimecode(position)}
          {duration > 0 && <span className={styles.total}> / {formatTimecode(duration)}</span>}
        </span>
        <div className={styles.buttons}>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary} ${ds.btnIcon}`}
            onClick={markStart}
            disabled={!playerReady}
          >
            <StepForward size={16} aria-hidden="true" /> Début ici
          </button>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary} ${ds.btnIcon}`}
            onClick={markEnd}
            disabled={!playerReady || Math.round(position) <= start}
            title={Math.round(position) <= start ? 'La fin doit venir après le début' : undefined}
          >
            <Flag size={16} aria-hidden="true" /> Fin ici
          </button>
          <button
            type="button"
            className={`${ds.btn} ${ds.btnTertiary} ${ds.btnIcon}`}
            onClick={togglePreview}
            disabled={!playerReady}
          >
            {previewing ? (
              <Square size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {previewing ? 'Arrêter' : 'Écouter l’extrait'}
          </button>
        </div>
      </div>
      {extractLength > 0 && (
        <p className={styles.summary}>
          Extrait de {formatTimecode(start)} à {formatTimecode(rangeEnd)} ({extractLength} s)
          {parsedEnd === null && ' : jusqu’à la fin de la vidéo'}
        </p>
      )}
      {extractLength > 0 && extractLength < TIMING.DEFAULT_TIME_LIMIT && (
        <p className={styles.warning}>
          Plus court qu’une manche ({TIMING.DEFAULT_TIME_LIMIT} s par défaut) : la lecture
          commencera un peu avant le début choisi.
        </p>
      )}
    </div>
  )
}
