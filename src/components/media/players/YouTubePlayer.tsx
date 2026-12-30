import styles from '@/components/media/MediaPlayer.module.scss'
import { useEffect, useRef, useState } from 'react'
import { extractYouTubeId, isBrokenLinkError } from '@/utils/youtube'
import { pickPlayableStart, normalizeStartTime } from '@/utils/timecode'
import { forceGenericIframeTitle, guardIframeTitle } from '@/utils/iframeTitle'
import Soundwave from '@/components/media/Soundwave'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'
import { Play, TriangleAlert } from 'lucide-react'
import { useMediaVolume } from '@/hooks/useMediaVolume'

// États du lecteur YouTube (YT.PlayerState)
const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const

/** Sans lecture après ce délai, le navigateur a sans doute refusé le son automatique */
const STALLED_MS = 2500

/** Sans image après ce délai, l'extrait se dit prêt quand même */
const PREROLL_MAX_MS = 10000

/** Sous-titres et paroles : YouTube les remet selon les réglages du joueur, et après un saut */
function hideCaptions(player: YT.Player) {
  try {
    player.unloadModule?.('captions')
  } catch {
    // Sans sous-titres, rien à couper
  }
}

function applyRate(player: YT.Player, rate: number) {
  try {
    if (player.getPlaybackRate?.() !== rate) player.setPlaybackRate?.(rate)
  } catch {
    // Lecteur pas encore prêt : la lecture la reposera
  }
}

interface YouTubePlayerProps {
  mediaUrl: string
  autoPlay?: boolean
  showVideo?: boolean
  restartVideo?: boolean
  onVideoRestarted?: () => void
  timeLimit?: number
  shouldPause?: boolean
  onMediaReady?: () => void
  onMediaStart?: () => void
  /** L'extrait ne se lit pas (vidéo retirée, privée, intégration refusée) : A-08 */
  onMediaError?: (code: number) => void
  startTime?: number // Timestamp serveur pour synchroniser le démarrage
  startSeconds?: number // Point de départ de l'extrait dans la vidéo (secondes)
  startFraction?: number // Départ aléatoire de la partie (voir pickPlayableStart)
  mediaDuration?: number // Durée connue (éditeur), prioritaire sur celle lue par le lecteur
  muted?: boolean // Son coupé localement
  gain?: number // Facteur de volume propre à l'extrait (égalisation, voir extractGain)
  rate?: number // Vitesse de lecture (« Vitesse folle ») ; 1 à la révélation
  /** Manche « À l'image » : la vidéo visible pendant la devinette, floutée de N px */
  veil?: number
  /**
   * La télé du salon : « prêt » n'est dit qu'une fois l'extrait vraiment chargé, lu un instant en
   * sourdine puis remis en pause. Le lecteur affiché ne suffit pas : une télé met encore plusieurs
   * secondes à remplir sa mémoire, que le chrono mangeait.
   */
  preroll?: boolean
}

/** Message affiché quand l'extrait ne peut pas être lu (le jeu continue) */
function MediaUnavailable({ onVideo }: { onVideo: boolean }) {
  return (
    // Manche « À l'image » : le cadre est noir, même en thème clair
    <div className={`${onVideo ? 'dark-theme ' : ''}${styles.mediaUnavailable}`} role="alert">
      <TriangleAlert size={28} aria-hidden="true" />
      <p>L’extrait ne peut pas être lu.</p>
    </div>
  )
}

export default function YouTubePlayer({
  mediaUrl,
  autoPlay = false,
  showVideo = false,
  restartVideo = false,
  onVideoRestarted,
  shouldPause = false,
  onMediaReady,
  onMediaStart,
  onMediaError,
  timeLimit,
  startSeconds = 0,
  startFraction,
  mediaDuration,
  muted = false,
  gain = 1,
  rate = 1,
  veil,
  preroll = false,
}: YouTubePlayerProps) {
  // Visible : à la révélation, ou floutée pendant une manche « À l'image »
  const visible = showVideo || veil !== undefined
  const { isReady, YT, error } = useYouTubeAPI()
  const playerRef = useRef<YT.Player | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const playerIdRef = useRef(`youtube-player-${Math.random().toString(36).substr(2, 9)}`)
  const hasStartedRef = useRef(false)
  const previousShowVideoRef = useRef(false) // Pour détecter le changement de showVideo
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPlayerReady, setIsPlayerReady] = useState(false)
  // Extrait illisible (vidéo supprimée, privée, intégration interdite…) : message lisible
  // pour le joueur, la manche continue (le chrono démarre via les replis de Game)
  const [playbackError, setPlaybackError] = useState(false)
  const [needsGesture, setNeedsGesture] = useState(false)
  const videoId = extractYouTubeId(mediaUrl)
  const startAt = normalizeStartTime(startSeconds)

  // Aucun lecteur ne viendra : « prêt » quand même, sinon tout le salon attend 8 s.
  // Au tour suivant : QuestionCard remet son attente à zéro dans un effet qui passe après
  const unplayable = !videoId || !!error
  useEffect(() => {
    if (!unplayable) return
    const timer = window.setTimeout(() => callbacksRef.current.onMediaReady?.(), 0)
    return () => window.clearTimeout(timer)
  }, [unplayable, mediaUrl])

  // Les événements du YT.Player sont branchés une seule fois, à sa création :
  // ils lisent les props via des refs pour ne jamais travailler sur des valeurs figées
  const showVideoRef = useRef(showVideo)
  showVideoRef.current = showVideo
  const startAtRef = useRef(startAt)
  startAtRef.current = startAt
  const timeLimitRef = useRef(timeLimit)
  timeLimitRef.current = timeLimit
  const startFractionRef = useRef(startFraction)
  startFractionRef.current = startFraction
  const mediaDurationRef = useRef(mediaDuration)
  mediaDurationRef.current = mediaDuration

  // Point de départ jouable : avancé si la vidéo est trop courte pour durer tout le chrono
  // depuis startSeconds (la durée n'est connue qu'une fois la vidéo chargée)
  const getPlayableStart = () => {
    // Durée relevée par l'éditeur en priorité (connue avant la lecture, identique pour tous)
    let duration: number | undefined = mediaDurationRef.current
    if (!duration) {
      try {
        duration = playerRef.current?.getDuration?.()
      } catch {
        duration = undefined
      }
    }
    return pickPlayableStart(
      startAtRef.current,
      duration,
      timeLimitRef.current,
      startFractionRef.current
    )
  }
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const rateRef = useRef(rate)
  rateRef.current = rate
  const volume = useMediaVolume() * gain
  const volumeRef = useRef(volume)
  volumeRef.current = volume
  const callbacksRef = useRef({ onMediaReady, onMediaStart, onMediaError })
  callbacksRef.current = { onMediaReady, onMediaStart, onMediaError }

  const shouldPauseRef = useRef(shouldPause)
  shouldPauseRef.current = shouldPause
  const prerollTimerRef = useRef<number | null>(null)
  const endPreroll = (player: YT.Player) => {
    if (prerollTimerRef.current === null) return
    clearTimeout(prerollTimerRef.current)
    prerollTimerRef.current = null
    if (!mutedRef.current) player.unMute()
  }

  // Initialiser le player quand l'API est prête
  useEffect(() => {
    if (!isReady || !YT || !videoId) {
      return
    }

    // Si le player existe déjà, ne pas le recréer
    if (playerRef.current) {
      return
    }

    // Attendre que le container soit monté
    if (!containerRef.current) {
      return
    }

    let timeoutId: number | null = null

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    // Anti-triche : titre générique sur l'iframe dès sa création (l'API y écrit le titre de la vidéo)
    const stopTitleGuard = guardIframeTitle(containerRef.current)

    // Créer le player avec l'API YouTube
    // Départ de la partie dès la création si la durée est connue (sinon départ minimum,
    // recalé au premier démarrage)
    const initialStart = getPlayableStart()
    const playerConfig: YT.PlayerOptions = {
      videoId: videoId,
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: autoPlay && !shouldPause ? 1 : 0,
        controls: showVideo ? 1 : 0,
        rel: 0, // Ne pas afficher de vidéos suggérées
        modestbranding: 1, // Logo YouTube minimal
        disablekb: 1, // Désactiver le clavier
        fs: 0, // Désactiver le plein écran
        iv_load_policy: 3, // Masquer les annotations
        playsinline: 1, // Lecture inline sur mobile
        // Paramètres pour minimiser les publicités (ne les bloque pas complètement)
        cc_load_policy: 0, // Pas de sous-titres par défaut
        origin: window.location.origin,
        // Point de départ de l'extrait : la vidéo est chargée directement à cette position
        ...(initialStart > 0 ? { start: initialStart } : {}),
      },
      events: {
        onReady: (event: YT.PlayerEvent) => {
          const player = event.target
          playerRef.current = player
          forceGenericIframeTitle(player.getIframe())
          if (mutedRef.current) player.mute()
          player.setVolume?.(Math.round(volumeRef.current))
          setIsPlayerReady(true)
          if (preroll && shouldPauseRef.current) {
            prerollTimerRef.current = window.setTimeout(
              () => callbacksRef.current.onMediaReady?.(),
              PREROLL_MAX_MS
            )
            player.mute()
            player.playVideo()
            return
          }
          callbacksRef.current.onMediaReady?.()
        },
        onError: (event: YT.OnErrorEvent) => {
          console.error('YouTube Player Error:', event.data)
          setPlaybackError(true)
          const code = Number(event.data)
          if (isBrokenLinkError(code)) callbacksRef.current.onMediaError?.(code)
          // Même en cas d'erreur, signaler que le média est "prêt" pour ne pas bloquer
          callbacksRef.current.onMediaReady?.()
        },
        // Le module des sous-titres vient de se charger
        onApiChange: (event: YT.OnApiChangeEvent) => hideCaptions(event.target),
        onStateChange: (event: YT.OnStateChangeEvent) => {
          const state = event.data
          // L'API peut réécrire le titre de l'iframe à chaque changement d'état
          forceGenericIframeTitle(event.target.getIframe?.())

          if (state === YT_STATE.PLAYING && prerollTimerRef.current !== null) {
            event.target.pauseVideo()
            // Durée enfin connue, départ corrigé : il se charge pendant l'attente
            const start = getPlayableStart()
            if (Math.abs(event.target.getCurrentTime() - start) > 1) {
              event.target.seekTo(start, true)
            }
            endPreroll(event.target)
            callbacksRef.current.onMediaReady?.()
          } else if (state === YT_STATE.PLAYING) {
            hideCaptions(event.target)
            // YouTube oublie une vitesse demandée avant la lecture
            applyRate(event.target, rateRef.current)
            setIsPlaying(true)
            if (!hasStartedRef.current) {
              hasStartedRef.current = true
              // La durée n'est souvent connue qu'à la lecture : recaler un départ trop tardif
              // pour que l'extrait dure jusqu'à la fin du chrono
              const playable = getPlayableStart()
              if (event.target.getCurrentTime() - playable > 1) {
                event.target.seekTo(playable, true)
              }
              // Le chrono de devinette démarre au premier PLAYING, jamais pendant le reveal
              if (!showVideoRef.current) {
                callbacksRef.current.onMediaStart?.()
              }
            }
          } else if (state === YT_STATE.ENDED) {
            // Vidéo plus courte que le chrono (ou fin atteinte) : on boucle depuis le début.
            // hasStartedRef reste vrai : onMediaStart ne repart pas (chrono non relancé).
            event.target.seekTo(0, true)
            event.target.playVideo()
          } else if (state === YT_STATE.PAUSED) {
            // hasStartedRef n'est pas réinitialisé : onMediaStart ne doit partir qu'une fois
            // par question (sinon le chrono de devinette redémarrerait)
            setIsPlaying(false)
          }
        },
      },
    }

    // Timeout de 30 secondes pour le chargement
    timeoutId = window.setTimeout(() => {
      cleanup()
      callbacksRef.current.onMediaReady?.()
    }, 30000)

    try {
      const player = new YT.Player(playerIdRef.current, playerConfig)
      playerRef.current = player
      forceGenericIframeTitle(containerRef.current?.querySelector('iframe'))
    } catch (err) {
      console.error('Error creating YouTube player:', err)
      cleanup()
      callbacksRef.current.onMediaReady?.()
    }

    // Cleanup
    return () => {
      cleanup()
      if (prerollTimerRef.current !== null) clearTimeout(prerollTimerRef.current)
      prerollTimerRef.current = null
      stopTitleGuard()
      if (playerRef.current) {
        try {
          playerRef.current.destroy()
        } catch (err) {
          console.error('Error destroying YouTube player:', err)
        }
        playerRef.current = null
        setIsPlayerReady(false)
      }
    }
  }, [isReady, YT, videoId]) // Ne recréer que si l'API est prête ou si la vidéo change

  // Passage en phase reveal : la vidéo devient visible et REPART du point de départ de
  // l'extrait (recalé pour durer tout le reveal). Le player n'est pas recréé.
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current) {
      return
    }

    // Détecter le passage de false à true (transition vers reveal)
    if (showVideo && !previousShowVideoRef.current) {
      try {
        const state = playerRef.current.getPlayerState()
        playerRef.current.seekTo(getPlayableStart(), true)
        if (
          !shouldPause &&
          (state === YT_STATE.PAUSED ||
            state === YT_STATE.CUED ||
            state === YT_STATE.UNSTARTED ||
            state === YT_STATE.ENDED ||
            state === YT_STATE.BUFFERING)
        ) {
          // Relancer la lecture
          playerRef.current.playVideo()
        }
      } catch (error) {
        console.error('Error resuming video in reveal phase:', error)
      }
    }

    previousShowVideoRef.current = showVideo
  }, [showVideo, isPlayerReady])

  // Gérer le pause/play
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current) {
      return
    }

    try {
      if (shouldPause) {
        // Le chargement en sourdine se met en pause tout seul
        if (prerollTimerRef.current === null) playerRef.current.pauseVideo()
      } else if (autoPlay && !hasStartedRef.current) {
        // Premier démarrage (game:go) : s'assurer d'être au point de départ de l'extrait
        endPreroll(playerRef.current)
        const start = getPlayableStart()
        if (Math.abs(playerRef.current.getCurrentTime() - start) > 1) {
          playerRef.current.seekTo(start, true)
        }
        playerRef.current.playVideo()
      } else if (autoPlay && playerRef.current.getPlayerState() === YT_STATE.PAUSED) {
        // Reprise après une pause (ex. popup de paramètres) : continuer à la position courante
        playerRef.current.playVideo()
      }
    } catch (error) {
      console.error('Error playing video:', error)
    }
  }, [shouldPause, autoPlay, isPlayerReady])

  // Lecture qui ne part pas (son automatique refusé : page rechargée, téléphone) : la
  // relancer, puis laisser le joueur la lancer d'un geste
  const isStalled =
    autoPlay && !shouldPause && isPlayerReady && !isPlaying && !playbackError && !visible
  useEffect(() => {
    if (!isStalled) return
    const timer = window.setTimeout(() => {
      playerRef.current?.playVideo()
      setNeedsGesture(true)
    }, STALLED_MS)
    return () => {
      clearTimeout(timer)
      setNeedsGesture(false)
    }
  }, [isStalled])

  // Couper / rétablir le son localement (sans toucher à la lecture)
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current) return
    try {
      if (muted) {
        playerRef.current.mute()
      } else if (prerollTimerRef.current === null && playerRef.current.isMuted?.()) {
        playerRef.current.unMute()
      }
    } catch (error) {
      console.error('Error toggling YouTube mute:', error)
    }
  }, [muted, isPlayerReady])

  useEffect(() => {
    if (isPlayerReady) playerRef.current?.setVolume?.(Math.round(volume))
  }, [volume, isPlayerReady])

  useEffect(() => {
    if (isPlayerReady && playerRef.current) applyRate(playerRef.current, rate)
  }, [rate, isPlayerReady])

  // Gérer le redémarrage
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current || !restartVideo) {
      return
    }

    if (videoId) {
      playerRef.current.loadVideoById(videoId, startAtRef.current)
      hasStartedRef.current = false
      if (onVideoRestarted) {
        onVideoRestarted()
      }
    }
  }, [restartVideo, videoId, isPlayerReady, onVideoRestarted])

  // Gérer le changement de vidéo (seulement si le player est déjà initialisé)
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current || !videoId) {
      return
    }

    // Ne charger la nouvelle vidéo que si elle est différente de celle actuellement chargée
    // On évite de recharger si c'est juste un changement de props
    const currentVideoId = playerRef.current.getVideoUrl()?.match(/[?&]v=([^&]+)/)?.[1]
    if (currentVideoId !== videoId) {
      playerRef.current.loadVideoById(videoId, startAtRef.current)
      hasStartedRef.current = false
    }
  }, [videoId, isPlayerReady])

  // Un téléphone n'accepte que le geste fait sur le lecteur lui-même : le temps du blocage,
  // il couvre le bouton ▶, transparent (rien de la vidéo ne se voit), et reçoit le toucher.
  // Pas 0 : Chrome ne transmet pas le toucher à une iframe d'opacité nulle
  const spread = visible || needsGesture

  // Ni pendant l'annonce de l'extrait, ni sur la réponse
  const unavailable = autoPlay && !showVideo && <MediaUnavailable onVideo={visible} />

  // Détail technique en console seulement (error.message est en anglais et sans intérêt
  // pour le joueur)
  if (unplayable) {
    return unavailable || null
  }

  if (!isReady) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div>Chargement de l'API YouTube...</div>
      </div>
    )
  }

  return (
    <div
      className={styles.youtubePlayer}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        gap: 0,
        flexShrink: 0,
        boxSizing: 'border-box',
      }}
    >
      {/* Player YouTube - toujours présent pour l'audio, visible seulement si showVideo est true */}
      <div
        ref={containerRef}
        // Pendant la devinette, le lecteur (et le document de l'iframe) est retiré de l'arbre
        // d'accessibilité : il n'y a rien à voir, et cela limite les fuites d'informations
        aria-hidden={showVideo ? undefined : true}
        style={{
          position: visible ? 'relative' : 'absolute',
          top: visible ? 'auto' : 0,
          left: visible ? 'auto' : 0,
          width: spread ? '100%' : '1px',
          height: spread ? '100%' : '1px',
          overflow: visible ? 'visible' : 'hidden',
          clip: spread ? 'auto' : 'rect(0, 0, 0, 0)',
          opacity: visible ? undefined : 0.01,
          // Réduit au rond du bouton : à 1 %, le titre de la vidéo se devinait en haut
          clipPath: visible || !needsGesture ? undefined : 'circle(3.5rem)',
          whiteSpace: visible ? 'normal' : 'nowrap',
          // Le flou baisse avec le chrono, puis tombe à la révélation
          filter: !showVideo && veil !== undefined ? `blur(${veil}px)` : 'none',
          transition: visible ? 'filter 0.4s linear, opacity 0.5s ease-out' : 'none',
          transform: visible ? 'scale(1)' : 'none',
          flex: visible ? '1 1 auto' : 'none',
          minHeight: visible ? 0 : 'auto',
          minWidth: visible ? 0 : 'auto',
          zIndex: visible ? 1 : needsGesture ? 3 : 0,
        }}
      >
        <div id={playerIdRef.current} style={{ width: '100%', height: '100%' }} />
      </div>
      {playbackError && unavailable}
      {/* Soundwaves - affichées seulement si showVideo est false */}
      {!visible && !playbackError && (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            flex: '1 1 auto',
            minHeight: 0,
            minWidth: 0,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <Soundwave isPlaying={isPlaying && !shouldPause} />
          {needsGesture && (
            <button
              type="button"
              className={styles.playButton}
              aria-label="Lancer le son"
              onClick={() => playerRef.current?.playVideo()}
            >
              <Play size={32} fill="currentColor" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
