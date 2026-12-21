import { loudnessGain } from '@/hooks/useMediaVolume'
import styles from '@/components/media/MediaPlayer.module.scss'
import { useEffect } from 'react'
import type { MediaType } from '@/types'
import { isYouTubeUrl } from '@/utils/youtube'
import YouTubePlayer from '@/components/media/players/YouTubePlayer'
import AudioPlayer from '@/components/media/players/AudioPlayer'
import VideoPlayer from '@/components/media/players/VideoPlayer'

interface MediaPlayerProps {
  type: MediaType
  mediaUrl: string
  autoPlay?: boolean
  showVideo?: boolean
  restartVideo?: boolean
  onVideoRestarted?: () => void
  timeLimit?: number // Durée du timer pour faire boucler la vidéo si nécessaire
  shouldPause?: boolean
  onMediaReady?: () => void
  onMediaStart?: () => void // Appelé quand le média commence vraiment à jouer
  onMediaError?: (code: number) => void // L'extrait YouTube ne se lit pas (A-08)
  onRevealVideoStart?: () => void // Callback appelé quand la vidéo display démarre en phase reveal
  startTime?: number // Timestamp serveur pour synchroniser le démarrage
  startSeconds?: number // Point de départ de l'extrait dans le média (secondes), voir getQuestionStartTime
  startFraction?: number // Départ aléatoire de la partie (voir pickPlayableStart)
  mediaDuration?: number // Durée connue du média (relevée par l'éditeur), en secondes
  muted?: boolean // Son coupé localement (bouton « Son » de la barre du haut)
  loudness?: number // Niveau mesuré de l'extrait (dB), voir loudnessGain
  /** Manche « À l'image » : la vidéo montrée floutée pendant la devinette (px) */
  veil?: number
}

export default function MediaPlayer({
  type,
  mediaUrl,
  autoPlay = false,
  showVideo = false,
  restartVideo = false,
  onVideoRestarted,
  timeLimit,
  shouldPause = false,
  onMediaReady,
  onMediaStart,
  onMediaError,
  onRevealVideoStart,
  startTime,
  startSeconds = 0,
  startFraction,
  mediaDuration,
  muted = false,
  loudness,
  veil,
}: MediaPlayerProps) {
  const gain = loudnessGain(loudness)
  useEffect(() => {
    if (type === 'image' && onMediaReady) {
      const img = new Image()
      let timeoutId: number | null = null
      const cleanup = () => {
        if (timeoutId) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
      }
      img.onload = () => {
        cleanup()
        onMediaReady()
      }
      img.onerror = () => {
        cleanup()
        onMediaReady()
      }
      timeoutId = window.setTimeout(() => {
        cleanup()
        onMediaReady()
      }, 30000)
      img.src = mediaUrl
      return cleanup
    }
  }, [type, mediaUrl, onMediaReady])

  if (isYouTubeUrl(mediaUrl)) {
    return (
      <YouTubePlayer
        mediaUrl={mediaUrl}
        autoPlay={autoPlay}
        showVideo={showVideo}
        restartVideo={restartVideo}
        onVideoRestarted={onVideoRestarted}
        timeLimit={timeLimit}
        shouldPause={shouldPause}
        onMediaReady={onMediaReady}
        onMediaStart={onMediaStart}
        onMediaError={onMediaError}
        onRevealVideoStart={onRevealVideoStart}
        startTime={startTime}
        startSeconds={startSeconds}
        startFraction={startFraction}
        mediaDuration={mediaDuration}
        muted={muted}
        gain={gain}
        veil={veil}
      />
    )
  }

  if (type === 'image') {
    return (
      <div
        className={styles.mediaPlayerImage}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src={mediaUrl}
          alt="Blindtest"
          className={styles.blindtestImage}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
            borderRadius: '0.5rem',
          }}
        />
      </div>
    )
  }

  if (type === 'audio') {
    return (
      <AudioPlayer
        mediaUrl={mediaUrl}
        autoPlay={autoPlay}
        shouldPause={shouldPause}
        onMediaReady={onMediaReady}
        onMediaStart={onMediaStart}
        startSeconds={startSeconds}
        startFraction={startFraction}
        mediaDuration={mediaDuration}
        timeLimit={timeLimit}
        muted={muted}
        gain={gain}
      />
    )
  }

  if (type === 'video') {
    return (
      <VideoPlayer
        mediaUrl={mediaUrl}
        autoPlay={autoPlay}
        showVideo={showVideo}
        shouldPause={shouldPause}
        restartVideo={restartVideo}
        onVideoRestarted={onVideoRestarted}
        onMediaReady={onMediaReady}
        onMediaStart={onMediaStart}
        onRevealVideoStart={onRevealVideoStart}
        startTime={startTime}
        timeLimit={timeLimit}
        startSeconds={startSeconds}
        startFraction={startFraction}
        mediaDuration={mediaDuration}
        muted={muted}
        gain={gain}
      />
    )
  }

  return null
}
