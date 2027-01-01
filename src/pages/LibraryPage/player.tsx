import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { toast } from 'sonner'
import type { Row } from '@/lib/bank/rows'
import { extractGain, useMediaVolume } from '@/hooks/useMediaVolume'
import { useMediaMuted } from '@/hooks/useMediaMuted'
import { useStable } from '@/hooks/useStable'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'
import { formatTimecode } from '@/utils/timecode'
import { hideCaptions, isBrokenLinkError } from '@/utils/youtube'

const POLL_MS = 250
/** Vidéos illisibles de suite avant de s'arrêter : ce n'est plus la vidéo, c'est YouTube */
const MAX_BROKEN = 3
/** `YT.PlayerState` */
const ENDED = 0
const PLAYING = 1
const PAUSED = 2

/** Deux plages d'une même vidéo sont deux sons */
export const isSameSound = (a: Row | null | undefined, b: Row | null | undefined) =>
  !!a && !!b && a.video === b.video && a.start === b.start

/**
 * L'écoute : une file de sons, celui qui joue, et ce qu'on en fait. `alone` : à la fin du son, on
 * s'arrête (une fiche est ouverte) au lieu de passer au suivant.
 */
export function useSoundPlayer(alone: boolean) {
  const [queue, setQueue] = useState<{ rows: Row[]; at: number } | null>(null)
  const [on, setOn] = useState(false)
  const ytRef = useRef<YT.Player | null>(null)
  const brokenRef = useRef(0)
  const now = queue?.rows[queue.at] ?? null

  const play = (rows: Row[], row: Row = rows[0]) => {
    const at = rows.findIndex((r) => r.id === row.id)
    if (at < 0) return
    // Le même son, repris dans une autre liste : il continue
    const same = isSameSound(rows[at], now)
    setQueue({ rows, at })
    if (same) ytRef.current?.playVideo?.()
    setOn(true)
  }
  const go = (at: number) => {
    setQueue((q) => q && { ...q, at: (at + q.rows.length) % q.rows.length })
    setOn(true)
  }
  const time = () => Math.max(0, (ytRef.current?.getCurrentTime?.() ?? 0) - (now?.start ?? 0))
  const length = () =>
    Math.max(
      1,
      (now?.end ?? (ytRef.current?.getDuration?.() || now?.duration) ?? 0) - (now?.start ?? 0)
    )
  const seek = (seconds: number) => ytRef.current?.seekTo?.((now?.start ?? 0) + seconds, true)
  const pause = () => {
    ytRef.current?.pauseVideo?.()
    setOn(false)
  }
  const resume = () => {
    if (time() >= length() - 0.5) seek(0)
    ytRef.current?.playVideo?.()
    setOn(true)
  }
  const finished = () => {
    if (!queue || alone || queue.at + 1 >= queue.rows.length) pause()
    else go(queue.at + 1)
  }

  return {
    now,
    on,
    queue: queue?.rows ?? [],
    at: queue?.at ?? 0,
    play,
    /** Le même son continue, au milieu d'une autre liste */
    follow: (rows: Row[]) => {
      const at = rows.findIndex((row) => isSameSound(row, now))
      if (at < 0) setQueue(null)
      else setQueue({ rows, at })
    },
    toggle: () => (on ? pause() : resume()),
    pause,
    next: () => queue && go(queue.at + 1),
    prev: () => queue && go(queue.at - 1),
    goTo: go,
    stop: () => setQueue(null),
    time,
    length,
    seek,
    /* Pour `SoundVideo` */
    ytRef,
    setOn,
    finished,
    broken: () => {
      toast.error(`« ${now?.title || now?.videoTitle} » est illisible.`)
      brokenRef.current += 1
      if (brokenRef.current >= MAX_BROKEN) setQueue(null)
      else finished()
    },
    works: () => {
      brokenRef.current = 0
    },
  }
}

export type SoundPlayer = ReturnType<typeof useSoundPlayer>

/**
 * La vidéo, une seule pour toute la page : elle passe du bandeau à la fiche par sa place en CSS,
 * jamais dans le DOM, où la bouger couperait le son.
 */
export function SoundVideo({ player, sheet }: { player: SoundPlayer; sheet: boolean }) {
  const { isReady: apiReady, error } = useYouTubeAPI()
  const mountRef = useRef<HTMLDivElement>(null)
  const [yt, setYt] = useState<YT.Player | null>(null)
  const now = player.now!
  const sound = `${now.video}|${now.start}`
  /** Le son chargé, et s'il a commencé : avant, le lecteur donne encore l'heure du précédent */
  const loadedRef = useRef('')
  const startedRef = useRef(false)
  const muted = useMediaMuted()
  const volume = Math.round(useMediaVolume() * extractGain(now))

  const load = useStable((target: YT.Player) => {
    if (loadedRef.current === sound) return
    loadedRef.current = sound
    startedRef.current = false
    target.loadVideoById(now.video, now.start)
  })
  const onState = useStable((target: YT.Player, state: number) => {
    hideCaptions(target)
    if (state === PLAYING) {
      startedRef.current = true
      player.works()
      player.setOn(true)
    } else if (state === PAUSED) player.setOn(false)
    else if (state === ENDED && startedRef.current) {
      startedRef.current = false
      player.finished()
    }
  })
  const onBroken = useStable(player.broken)

  useEffect(() => {
    const container = mountRef.current
    if (!apiReady || !window.YT || !container) return
    // L'API remplace l'élément qu'on lui donne par son iframe : un nœud hors de React
    const mount = document.createElement('div')
    container.appendChild(mount)
    loadedRef.current = sound
    const created = new window.YT.Player(mount as unknown as string, {
      videoId: now.video,
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, start: now.start },
      events: {
        onReady: () => {
          player.ytRef.current = created
          setYt(created)
        },
        onApiChange: ({ target }) => hideCaptions(target),
        onStateChange: ({ target, data }) => onState(target, data),
        onError: ({ data }) => isBrokenLinkError(data) && onBroken(),
      },
    })
    return () => {
      player.ytRef.current = null
      setYt(null)
      created.destroy?.()
      container.replaceChildren()
    }
  }, [apiReady])

  useEffect(() => {
    if (yt) load(yt)
  }, [yt, sound])

  const check = useStable(() => {
    if (!now.end || !startedRef.current) return
    if (player.time() < now.end - now.start) return
    startedRef.current = false
    player.finished()
  })
  useEffect(() => {
    const timer = window.setInterval(check, POLL_MS)
    return () => window.clearInterval(timer)
  }, [check])

  useEffect(() => {
    yt?.setVolume(volume)
  }, [yt, volume])
  useEffect(() => {
    if (muted) yt?.mute()
    else yt?.unMute()
  }, [yt, muted])

  return (
    <div
      className={styles.video}
      data-at={sheet ? 'window' : 'banner'}
      data-testid="player"
      // Une fenêtre Radix cache le reste de la page aux lecteurs d'écran, sauf les zones annoncées
      aria-live="off"
    >
      <div ref={mountRef} />
      {error && <p>Le lecteur YouTube ne s’est pas chargé.</p>}
    </div>
  )
}

/** Où en est le son ; la barre le déplace. `idle` : il ne joue pas, et voici sa durée */
export function Progress({ player, idle }: { player: SoundPlayer; idle?: number }) {
  const [at, setAt] = useState({ time: 0, length: 1 })
  const read = useStable(() =>
    setAt(
      idle === undefined
        ? { time: player.time(), length: player.length() }
        : { time: 0, length: idle }
    )
  )
  useEffect(() => {
    read()
    const timer = window.setInterval(read, POLL_MS)
    return () => window.clearInterval(timer)
  }, [read, idle])
  const time = Math.min(at.time, at.length)
  return (
    <div className={styles.progress}>
      <span>{formatTimecode(Math.floor(time))}</span>
      <input
        type="range"
        min={0}
        max={Math.ceil(at.length)}
        value={Math.floor(time)}
        disabled={idle !== undefined}
        aria-label="Position"
        aria-valuetext={formatTimecode(Math.floor(time))}
        style={{ '--p': `${(100 * time) / at.length}%` } as CSSProperties}
        onChange={(event) => {
          player.seek(Number(event.target.value))
          setAt({ ...at, time: Number(event.target.value) })
        }}
      />
      <span>{formatTimecode(Math.floor(at.length))}</span>
    </div>
  )
}
