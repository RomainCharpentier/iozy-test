import { useEffect, useRef } from 'react'
import styles from '@/pages/GamePage/ui/end/EndOfGame.module.scss'
import { X } from 'lucide-react'
import type { RecapRound } from '@/lib/game/recap'
import { extractYouTubeId, hideCaptions } from '@/utils/youtube'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'

/**
 * « Réécouter » (A-04) : l'extrait relu au départ joué pendant la partie, dans une carte en
 * bas de l'écran de fin. YouTube : lecteur intégré (sans cookie) avec ses commandes ;
 * fichiers audio et vidéo : le lecteur du navigateur ; image : l'image.
 */
export default function ReplayPlayer({
  round,
  start,
  onClose,
}: {
  round: RecapRound
  start: number
  onClose: () => void
}) {
  const youtubeId = extractYouTubeId(round.mediaUrl)
  const fragment = `#t=${start}`
  const frameRef = useRef<HTMLIFrameElement>(null)
  const { isReady } = useYouTubeAPI()

  // L'API se branche sur l'iframe déjà posée, sans `destroy` : React la retire lui-même
  useEffect(() => {
    if (!isReady || !frameRef.current) return
    new window.YT.Player(frameRef.current as unknown as string, {
      events: {
        onApiChange: ({ target }) => hideCaptions(target),
        onStateChange: ({ target }) => hideCaptions(target),
      },
    })
  }, [isReady, youtubeId])

  let media
  if (youtubeId) {
    const params = new URLSearchParams({
      autoplay: '1',
      start: String(start),
      rel: '0',
      playsinline: '1',
      enablejsapi: '1',
      origin: window.location.origin,
    })
    media = (
      <iframe
        ref={frameRef}
        className={styles.replayFrame}
        src={`https://www.youtube-nocookie.com/embed/${youtubeId}?${params}`}
        title={`Réécouter : ${round.answer}`}
        allow="autoplay; encrypted-media"
        data-testid="replay-frame"
      />
    )
  } else if (round.type === 'image') {
    media = <img className={styles.replayFrame} src={round.mediaUrl} alt={round.answer} />
  } else if (round.type === 'audio') {
    media = (
      <audio className={styles.replayAudio} src={round.mediaUrl + fragment} controls autoPlay />
    )
  } else {
    media = (
      <video
        className={styles.replayFrame}
        src={round.mediaUrl + fragment}
        controls
        autoPlay
        playsInline
      />
    )
  }

  return (
    <aside
      className={`iozy-verre--fort ${styles.replay}`}
      aria-label={`Réécouter ${round.answer}`}
      data-testid="replay"
    >
      <div className={styles.replayHeader}>
        <span className={styles.replayEq} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
        <span className={styles.replayText}>
          <strong>{round.answer}</strong>
          <span>l’extrait {round.index + 1}, au départ joué</span>
        </span>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onClose}
          aria-label="Fermer le lecteur"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {media}
    </aside>
  )
}
