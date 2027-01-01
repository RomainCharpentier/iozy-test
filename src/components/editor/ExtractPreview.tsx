import { useEffect, useRef, useState } from 'react'
import { Play } from 'lucide-react'
import styles from '@/components/editor/Editor.module.scss'
import ThemeIcon from '@/components/common/ThemeIcon'
import { getYouTubeThumbnailUrl, hideCaptions } from '@/utils/youtube'
import { endOf, type ExtractDraft } from '@/components/editor/extractDraft'
import { parseTimecode } from '@/utils/timecode'
import { useMediaMuted } from '@/hooks/useMediaMuted'
import { extractGain, useMediaVolume } from '@/hooks/useMediaVolume'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'

/** La vignette de la vidéo ; un clic joue l'extrait sur place. À recréer (`key`) par extrait. */
export default function ExtractPreview({
  videoId,
  draft,
  onPlay,
}: {
  videoId: string | null
  draft: Pick<ExtractDraft, 'categories' | 'startText' | 'endText' | 'loudness' | 'volume'>
  /** Pour qui tient lui-même le lecteur */
  onPlay?: () => void
}) {
  const [playing, setPlaying] = useState(false)

  if (!videoId) {
    return (
      <div className={styles.preview}>
        <ThemeIcon categoryId={draft.categories[0] ?? ''} size={40} />
      </div>
    )
  }
  if (playing) return <ExtractPlayer videoId={videoId} draft={draft} />
  return (
    <button
      type="button"
      className={styles.preview}
      onClick={onPlay ?? (() => setPlaying(true))}
      aria-label="Écouter l’extrait"
    >
      <img src={getYouTubeThumbnailUrl(videoId)} alt="" />
      <span className={styles.previewPlay}>
        <Play size={28} fill="currentColor" aria-hidden="true" />
      </span>
    </button>
  )
}

/** L'extrait au volume de la partie : le curseur de la fiche s'entend en direct */
export function ExtractPlayer({
  videoId,
  draft,
}: {
  videoId: string
  draft: Pick<ExtractDraft, 'startText' | 'endText' | 'loudness' | 'volume'>
}) {
  const { isReady: apiReady, error } = useYouTubeAPI()
  const containerRef = useRef<HTMLDivElement>(null)
  const [player, setPlayer] = useState<YT.Player | null>(null)
  const muted = useMediaMuted()
  const volume = Math.round(useMediaVolume() * extractGain(draft))
  // La plage du clic : la changer ensuite ne relance pas la lecture
  const [range] = useState({
    start: parseTimecode(draft.startText) ?? 0,
    end: endOf(draft) ?? undefined,
  })

  useEffect(() => {
    const container = containerRef.current
    if (!apiReady || !window.YT || !container) return
    // L'API remplace l'élément qu'on lui donne par son iframe : un nœud hors de React
    const mount = document.createElement('div')
    container.appendChild(mount)
    const created = new window.YT.Player(mount as unknown as string, {
      videoId,
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, ...range },
      events: {
        onReady: () => setPlayer(created),
        onApiChange: ({ target }) => hideCaptions(target),
        onStateChange: ({ target }) => hideCaptions(target),
      },
    })
    return () => {
      setPlayer(null)
      created.destroy?.()
      container.replaceChildren()
    }
  }, [apiReady, videoId, range])

  useEffect(() => {
    player?.setVolume(volume)
  }, [player, volume])

  useEffect(() => {
    if (muted) player?.mute()
    else player?.unMute()
  }, [player, muted])

  return (
    <div className={styles.preview}>
      <div ref={containerRef} />
      {error && <p>Le lecteur YouTube ne s’est pas chargé.</p>}
    </div>
  )
}
