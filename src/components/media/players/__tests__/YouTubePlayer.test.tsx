/**
 * Tests du lecteur YouTube : point de départ, continuité au reveal, titre masqué
 * (l'API IFrame est remplacée par un faux lecteur)
 */
import { vi } from 'vitest'
import { render, act, screen, fireEvent } from '@testing-library/react'
import { GENERIC_PLAYER_TITLE } from '@/utils/iframeTitle'

const VIDEO_TITLE = 'One Piece OP 1 - We Are! Lyrics'

type Events = {
  onReady?: (event: { target: FakePlayer }) => void
  onStateChange?: (event: { target: FakePlayer; data: number }) => void
  onApiChange?: (event: { target: FakePlayer }) => void
}

class FakePlayer {
  static instances: FakePlayer[] = []
  state = 5 // CUED
  currentTime = 0
  iframe: HTMLIFrameElement
  options: { videoId: string; playerVars: Record<string, unknown>; events: Events }
  seekTo = vi.fn((seconds: number) => {
    this.currentTime = seconds
  })
  playVideo = vi.fn(() => this.setState(1))
  pauseVideo = vi.fn(() => this.setState(2))
  loadVideoById = vi.fn()
  cueVideoById = vi.fn()
  isMutedFlag = false
  mute = vi.fn(() => {
    this.isMutedFlag = true
  })
  unMute = vi.fn(() => {
    this.isMutedFlag = false
  })
  isMuted = () => this.isMutedFlag
  unloadModule = vi.fn()
  setVolume = vi.fn()
  destroy = vi.fn()

  constructor(elementId: string, options: FakePlayer['options']) {
    this.options = options
    // Comme l'API : le placeholder est remplacé par une iframe titrée avec le titre de la vidéo
    this.iframe = document.createElement('iframe')
    this.iframe.setAttribute('title', VIDEO_TITLE)
    document.getElementById(elementId)?.replaceWith(this.iframe)
    FakePlayer.instances.push(this)
  }

  getPlayerState = () => this.state
  getCurrentTime = () => this.currentTime
  duration = 300
  getDuration = () => this.duration
  getIframe = () => this.iframe
  getVideoUrl = () => `https://www.youtube.com/watch?v=${this.options.videoId}`

  ready() {
    // L'API réécrit le titre au chargement
    this.iframe.setAttribute('title', VIDEO_TITLE)
    this.options.events.onReady?.({ target: this })
  }

  setState(state: number) {
    this.state = state
    this.options.events.onStateChange?.({ target: this, data: state })
  }
}

const fakeYT = { Player: FakePlayer }
let api: { isReady: boolean; YT: unknown; error: Error | null } = {
  isReady: true,
  YT: fakeYT,
  error: null,
}

vi.mock('@/hooks/useMediaVolume', () => ({ useMediaVolume: () => 60 }))

vi.mock('@/hooks/useYouTubeAPI', () => ({
  useYouTubeAPI: () => api,
}))

import YouTubePlayer from '@/components/media/players/YouTubePlayer'

const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)))

const URL = 'https://www.youtube.com/watch?v=abc123'

function setup(startSeconds = 30, timeLimit = 20) {
  const onMediaReady = vi.fn()
  const onMediaStart = vi.fn()
  const baseProps = { mediaUrl: URL, startSeconds, timeLimit, onMediaReady, onMediaStart }
  const utils = render(
    <YouTubePlayer {...baseProps} autoPlay={false} shouldPause showVideo={false} />
  )
  const player = FakePlayer.instances[FakePlayer.instances.length - 1]
  act(() => player.ready())
  return { ...utils, player, baseProps, onMediaReady, onMediaStart }
}

beforeEach(() => {
  FakePlayer.instances = []
})

describe('YouTubePlayer - volume', () => {
  it('joue l’extrait à son facteur du volume de l’appareil', () => {
    render(<YouTubePlayer mediaUrl={URL} gain={0.5} />)
    const [player] = FakePlayer.instances
    act(() => player.ready())
    expect(player.setVolume).toHaveBeenLastCalledWith(30)
  })
})

describe('YouTubePlayer - la télé (`preroll`)', () => {
  it('ne se dit prêt qu’une fois l’extrait lu en sourdine, puis part avec le son', () => {
    const props = { mediaUrl: URL, startSeconds: 30, timeLimit: 20, preroll: true }
    const onMediaReady = vi.fn()
    const onMediaStart = vi.fn()
    const { rerender } = render(
      <YouTubePlayer {...props} {...{ onMediaReady, onMediaStart }} shouldPause />
    )
    const player = FakePlayer.instances[0]
    // Une télé met du temps à charger : la lecture demandée ne part pas tout de suite
    player.playVideo.mockImplementationOnce(() => player.setState(3))
    act(() => player.ready())
    expect(player.isMutedFlag).toBe(true)
    expect(player.pauseVideo).not.toHaveBeenCalled()
    expect(onMediaReady).not.toHaveBeenCalled()

    act(() => player.setState(1))
    expect(player.state).toBe(2)
    expect(player.currentTime).toBe(30)
    expect(player.isMutedFlag).toBe(false)
    expect(onMediaReady).toHaveBeenCalledTimes(1)
    expect(onMediaStart).not.toHaveBeenCalled()

    rerender(
      <YouTubePlayer {...props} {...{ onMediaReady, onMediaStart }} autoPlay shouldPause={false} />
    )
    expect(player.state).toBe(1)
    expect(onMediaStart).toHaveBeenCalledTimes(1)
  })

  it('départ donné pendant le chargement : le son revient quand même', () => {
    const props = { mediaUrl: URL, startSeconds: 0, timeLimit: 20, preroll: true }
    const { rerender } = render(<YouTubePlayer {...props} shouldPause />)
    const player = FakePlayer.instances[0]
    player.playVideo.mockImplementation(() => player.setState(3))
    act(() => player.ready())
    rerender(<YouTubePlayer {...props} autoPlay shouldPause={false} />)
    act(() => player.setState(1))
    expect(player.isMutedFlag).toBe(false)
    expect(player.state).toBe(1)
  })
})

describe('YouTubePlayer - point de départ', () => {
  it('coupe les sous-titres à leur chargement et à chaque reprise de lecture', () => {
    const { player } = setup()
    act(() => player.options.events.onApiChange?.({ target: player }))
    act(() => player.setState(1))
    act(() => player.setState(3))
    act(() => player.setState(1))
    expect(player.unloadModule.mock.calls).toEqual([['captions'], ['captions'], ['captions']])
  })

  it('charge la vidéo au point de départ (playerVars.start)', () => {
    const { player } = setup(30)
    expect(player.options.playerVars.start).toBe(30)
  })

  it("n'ajoute pas de start pour un départ à 0", () => {
    const { player } = setup(0)
    expect(player.options.playerVars.start).toBeUndefined()
  })

  it('démarre au point de départ au game:go, une seule fois', () => {
    const { player, rerender, baseProps, onMediaStart } = setup(30)
    expect(player.playVideo).not.toHaveBeenCalled()

    // game:go : autoPlay et plus de pause
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    expect(player.seekTo).toHaveBeenCalledWith(30, true)
    expect(player.playVideo).toHaveBeenCalledTimes(1)
    expect(onMediaStart).toHaveBeenCalledTimes(1)
  })
})

describe('YouTubePlayer - lecture bloquée par le navigateur', () => {
  afterEach(() => vi.useRealTimers())

  it('relance la lecture, puis propose un bouton qui disparaît dès que le son part', () => {
    vi.useFakeTimers()
    const { player, rerender, baseProps, onMediaStart } = setup(30)
    // Lecture automatique refusée : playVideo ne change rien
    player.playVideo.mockImplementation(() => {})
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    expect(screen.queryByRole('button', { name: 'Lancer le son' })).toBeNull()

    act(() => vi.advanceTimersByTime(2500))
    expect(player.playVideo).toHaveBeenCalledTimes(2)
    // Le lecteur, transparent, couvre le bouton pour recevoir le toucher
    const box = player.iframe.parentElement as HTMLElement
    expect(box.style.opacity).toBe('0.01')
    expect(box.style.clipPath).toBe('circle(3.5rem)')
    expect(box.style.width).toBe('100%')
    // Le bouton reste au clavier
    player.playVideo.mockImplementation(() => player.setState(1))
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le son' }))
    expect(onMediaStart).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Lancer le son' })).toBeNull()
  })

  it('ne propose rien tant que la manche attend le départ', () => {
    vi.useFakeTimers()
    setup(30)
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.queryByRole('button', { name: 'Lancer le son' })).toBeNull()
  })
})

describe('YouTubePlayer - relance au reveal', () => {
  it('la vidéo repart du point de départ, sans recréer ni recharger le lecteur', async () => {
    const { player, rerender, baseProps, onMediaStart } = setup(30)
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    player.seekTo.mockClear()
    player.playVideo.mockClear()
    player.currentTime = 44 // 14 s de devinette après le départ à 30 s

    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo />)
    // Laisser passer d'éventuels traitements différés (l'ancien code faisait seekTo(0) après 100 ms)
    await act(() => new Promise((resolve) => setTimeout(resolve, 150)))

    expect(FakePlayer.instances).toHaveLength(1)
    expect(player.destroy).not.toHaveBeenCalled()
    expect(player.loadVideoById).not.toHaveBeenCalled()
    // Relance au point de départ de l'extrait (une seule fois), la lecture continue
    expect(player.seekTo).toHaveBeenCalledTimes(1)
    expect(player.seekTo).toHaveBeenCalledWith(30, true)
    expect(player.currentTime).toBe(30)
    expect(player.playVideo).not.toHaveBeenCalled()
    // Le chrono de devinette n'est pas relancé
    expect(onMediaStart).toHaveBeenCalledTimes(1)
  })

  it('relance au point de départ et reprend la lecture si la vidéo était en pause', () => {
    const { player, rerender, baseProps, onMediaStart } = setup(30)
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    act(() => player.setState(2)) // PAUSED
    player.seekTo.mockClear()
    player.playVideo.mockClear()
    player.currentTime = 40

    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo />)

    expect(player.seekTo).toHaveBeenCalledWith(30, true)
    expect(player.playVideo).toHaveBeenCalledTimes(1)
    expect(player.currentTime).toBe(30)
    expect(onMediaStart).toHaveBeenCalledTimes(1)
  })

  it('vidéo terminée (plus courte que le chrono) : boucle depuis le début sans relancer le chrono', () => {
    const { player, rerender, baseProps, onMediaStart } = setup(30)
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    player.seekTo.mockClear()
    player.playVideo.mockClear()
    act(() => player.setState(0)) // ENDED
    expect(player.seekTo).toHaveBeenCalledWith(0, true)
    expect(player.playVideo).toHaveBeenCalledTimes(1)
    expect(onMediaStart).toHaveBeenCalledTimes(1)

    // Au reveal : relance au point de départ de l'extrait
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo />)
    expect(player.seekTo).toHaveBeenLastCalledWith(30, true)
  })

  it('un premier démarrage pendant le reveal ne relance pas le chrono de devinette', () => {
    const { player, rerender, baseProps, onMediaStart } = setup(30)
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo />)
    expect(player.playVideo).toHaveBeenCalled()
    expect(onMediaStart).not.toHaveBeenCalled()
  })
})

describe('YouTubePlayer - titre de la vidéo masqué', () => {
  it("l'iframe porte un titre générique dès la création et après onReady", async () => {
    const { player, container } = setup(0)
    await flush()
    expect(player.iframe.getAttribute('title')).toBe(GENERIC_PLAYER_TITLE)
    expect(container.innerHTML).not.toContain(VIDEO_TITLE)
  })

  it("le titre générique est réappliqué quand l'API le réécrit", async () => {
    const { player, container } = setup(0)
    player.iframe.setAttribute('title', VIDEO_TITLE)
    await flush()
    expect(player.iframe.getAttribute('title')).toBe(GENERIC_PLAYER_TITLE)
    expect(container.innerHTML).not.toContain(VIDEO_TITLE)
  })

  it("le lecteur est masqué de l'arbre d'accessibilité pendant la devinette", () => {
    const { player, rerender, baseProps } = setup(0)
    expect(player.iframe.closest('[aria-hidden="true"]')).not.toBeNull()
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo />)
    expect(player.iframe.closest('[aria-hidden="true"]')).toBeNull()
  })
})

describe('YouTubePlayer - son coupé localement', () => {
  it('coupe puis rétablit le son sans toucher à la lecture', () => {
    const { player, rerender, baseProps } = setup(30)
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    player.playVideo.mockClear()
    player.pauseVideo.mockClear()
    player.seekTo.mockClear()

    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} muted />)
    expect(player.mute).toHaveBeenCalledTimes(1)
    expect(player.isMuted()).toBe(true)

    rerender(
      <YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} muted={false} />
    )
    expect(player.unMute).toHaveBeenCalledTimes(1)
    expect(player.isMuted()).toBe(false)
    expect(player.playVideo).not.toHaveBeenCalled()
    expect(player.pauseVideo).not.toHaveBeenCalled()
    expect(player.seekTo).not.toHaveBeenCalled()
  })

  it('un lecteur créé alors que le son est coupé démarre muet', () => {
    const utils = render(
      <YouTubePlayer mediaUrl={URL} autoPlay={false} shouldPause showVideo={false} muted />
    )
    const player = FakePlayer.instances[FakePlayer.instances.length - 1]
    act(() => player.ready())
    expect(player.isMuted()).toBe(true)
    utils.unmount()
  })
})

describe('YouTubePlayer - départ adapté à la durée de la vidéo', () => {
  it('départ trop tardif : avancé pour que l’extrait dure jusqu’à la fin du chrono', () => {
    const { player, rerender, baseProps } = setup(290, 20)
    player.duration = 300 // 290 + 20 s dépasserait la fin
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    expect(player.seekTo).toHaveBeenCalledWith(280, true)

    // Au reveal, même départ recalé
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo />)
    expect(player.seekTo).toHaveBeenLastCalledWith(280, true)
  })

  it('durée inconnue au départ : recalage au premier PLAYING', () => {
    const { player, rerender, baseProps } = setup(290, 20)
    player.duration = 0 // pas encore connue
    // Comme l'API réelle : PLAYING arrive plus tard (après chargement), pas pendant playVideo
    player.playVideo.mockImplementation(() => {})
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    player.seekTo.mockClear()
    player.duration = 300
    player.currentTime = 290
    act(() => player.setState(1)) // PLAYING
    expect(player.seekTo).toHaveBeenCalledWith(280, true)
  })

  it('départ compatible avec la durée : inchangé', () => {
    const { player, rerender, baseProps } = setup(30, 20)
    rerender(<YouTubePlayer {...baseProps} autoPlay shouldPause={false} showVideo={false} />)
    expect(player.seekTo.mock.calls.every(([seconds]) => seconds === 30)).toBe(true)
  })
})

describe('YouTubePlayer - départ aléatoire', () => {
  it('durée connue (éditeur) : le lecteur est créé directement au départ tiré', () => {
    render(
      <YouTubePlayer
        mediaUrl={URL}
        startSeconds={0}
        timeLimit={20}
        startFraction={0.5}
        mediaDuration={213}
        autoPlay={false}
        shouldPause
      />
    )
    const player = FakePlayer.instances[FakePlayer.instances.length - 1]
    expect(player.options.playerVars.start).toBe(97)
  })

  it('reveal : relance au même départ tiré', () => {
    const props = {
      mediaUrl: URL,
      startSeconds: 0,
      timeLimit: 20,
      startFraction: 0.5,
      mediaDuration: 213,
    }
    const { rerender } = render(
      <YouTubePlayer {...props} autoPlay={false} shouldPause showVideo={false} />
    )
    const player = FakePlayer.instances[FakePlayer.instances.length - 1]
    act(() => player.ready())
    rerender(<YouTubePlayer {...props} autoPlay shouldPause={false} showVideo={false} />)
    player.currentTime = 110
    rerender(<YouTubePlayer {...props} autoPlay shouldPause={false} showVideo />)
    expect(player.seekTo).toHaveBeenLastCalledWith(97, true)
  })
})

describe('YouTubePlayer - YouTube ne se charge pas', () => {
  beforeEach(() => {
    api = { isReady: false, YT: null, error: new Error('bloqué') }
  })
  afterEach(() => {
    api = { isReady: true, YT: fakeYT, error: null }
  })

  it('dit « prêt » tout de suite, à chaque extrait : le salon n’attend pas', async () => {
    const onMediaReady = vi.fn()
    const props = { autoPlay: false, showVideo: false, onMediaReady }
    const { rerender } = render(<YouTubePlayer {...props} mediaUrl={URL} />)
    await flush()
    expect(onMediaReady).toHaveBeenCalledTimes(1)
    rerender(<YouTubePlayer {...props} mediaUrl="https://www.youtube.com/watch?v=def456" />)
    await flush()
    expect(onMediaReady).toHaveBeenCalledTimes(2)
  })

  it('le message ne couvre ni l’annonce de l’extrait, ni la réponse', () => {
    const message = () => screen.queryByText(/ne peut pas être lu/)
    const { rerender } = render(<YouTubePlayer mediaUrl={URL} autoPlay={false} showVideo={false} />)
    expect(message()).toBeNull()
    rerender(<YouTubePlayer mediaUrl={URL} autoPlay showVideo={false} />)
    expect(message()).not.toBeNull()
    rerender(<YouTubePlayer mediaUrl={URL} autoPlay showVideo />)
    expect(message()).toBeNull()
  })
})
