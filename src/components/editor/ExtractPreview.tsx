import { useState } from 'react'
import { Play } from 'lucide-react'
import styles from '@/components/editor/Editor.module.scss'
import ThemeIcon from '@/components/common/ThemeIcon'
import { getYouTubeThumbnailUrl } from '@/utils/youtube'
import { endOf, type ExtractDraft } from '@/components/editor/extractDraft'
import { parseTimecode } from '@/utils/timecode'

/** La vignette de la vidéo ; un clic joue l'extrait sur place. À recréer (`key`) par extrait. */
export default function ExtractPreview({
  videoId,
  draft,
}: {
  videoId: string | null
  draft: ExtractDraft
}) {
  const [src, setSrc] = useState<string | null>(null)

  if (!videoId) {
    return (
      <div className={styles.preview}>
        <ThemeIcon categoryId={draft.categories[0] ?? ''} size={40} />
      </div>
    )
  }
  if (src) {
    return (
      <div className={styles.preview}>
        <iframe src={src} title="Lecture de l’extrait" allow="autoplay; encrypted-media" />
      </div>
    )
  }
  const play = () => {
    const end = endOf(draft)
    const params = new URLSearchParams({
      autoplay: '1',
      rel: '0',
      playsinline: '1',
      start: String(parseTimecode(draft.startText) ?? 0),
      ...(end ? { end: String(end) } : {}),
    })
    setSrc(`https://www.youtube.com/embed/${videoId}?${params}`)
  }
  return (
    <button type="button" className={styles.preview} onClick={play} aria-label="Écouter l’extrait">
      <img src={getYouTubeThumbnailUrl(videoId)} alt="" />
      <span className={styles.previewPlay}>
        <Play size={28} fill="currentColor" aria-hidden="true" />
      </span>
    </button>
  )
}
