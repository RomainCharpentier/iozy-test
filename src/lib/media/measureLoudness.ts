/**
 * Mesure le niveau d'un extrait YouTube en l'écoutant : YouTube refuse de donner le sien au serveur
 * en ligne (anti-robot) et le lecteur intégré ne le dit pas. Le navigateur capte donc le son de
 * l'onglet, après l'accord de la personne, pendant qu'un lecteur à part joue des passages de l'extrait.
 * Chrome et Edge sur ordinateur seulement.
 */

/** Le niveau que YouTube appelle 0 dB, en LUFS */
const YOUTUBE_REFERENCE_LUFS = -14
const BLOCK_MS = 400
/** Des passages répartis sur l'extrait : en partie, le départ est au hasard, et une intro est douce */
const PASSAGES = 6
const MIN_PASSAGES = 4
const BLOCKS_PER_PASSAGE = 5
/** Ce que l'analyseur garde du passage d'avant */
const SETTLE_MS = 500
const START_TIMEOUT_MS = 15000
/** `YT.PlayerState.PLAYING` */
const PLAYING = 1

export const canMeasureLoudness = () =>
  typeof navigator.mediaDevices?.getDisplayMedia === 'function' && 'chrome' in window

/**
 * Le niveau (dB YouTube, au dixième) d'une suite de blocs, chacun donné par son énergie moyenne.
 * Comme la norme BS.1770, les silences puis les passages bien plus faibles ne comptent pas.
 */
export function loudnessOfBlocks(energies: number[]): number | null {
  const lufs = (energy: number) => -0.691 + 10 * Math.log10(energy)
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  const heard = energies.filter((energy) => lufs(energy) > -70)
  if (heard.length === 0) return null
  const floor = lufs(mean(heard)) - 10
  const level = lufs(mean(heard.filter((energy) => lufs(energy) > floor)))
  return Math.round((level - YOUTUBE_REFERENCE_LUFS) * 10) / 10
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Un lecteur invisible (hors de l'écran, Chrome le ralentirait), au volume entier, qui joue déjà quand la promesse aboutit */
function playAside(videoId: string, start: number) {
  const host = document.createElement('div')
  host.style.cssText =
    'position:fixed;right:0;bottom:0;width:200px;height:200px;opacity:0;pointer-events:none'
  host.setAttribute('aria-hidden', 'true')
  const mount = document.createElement('div')
  host.appendChild(mount)
  document.body.appendChild(host)
  let player: YT.Player | undefined
  const playing = new Promise<void>((resolve, reject) => {
    setTimeout(() => reject(new Error('La vidéo ne démarre pas')), START_TIMEOUT_MS)
    player = new window.YT.Player(mount as unknown as string, {
      videoId,
      playerVars: { autoplay: 1, playsinline: 1, start },
      events: {
        onReady: () => {
          player?.unMute()
          player?.setVolume(100)
          player?.playVideo()
        },
        onStateChange: ({ data }) => (data as number) === PLAYING && resolve(),
        onError: () => reject(new Error('Vidéo illisible')),
      },
    })
  })
  /** Se place à une fraction de l'extrait ; faux si la lecture n'y reprend pas */
  const jump = async (fraction: number, end?: number) => {
    const last = Math.max(start, (end ?? player?.getDuration() ?? start) - 4)
    player?.seekTo(start + fraction * (last - start), true)
    await wait(SETTLE_MS)
    const isPlaying = () => (player?.getPlayerState() as number) === PLAYING
    for (let i = 0; i < 25 && !isPlaying(); i++) await wait(200)
    await wait(SETTLE_MS)
    return isPlaying()
  }
  const stop = () => {
    player?.destroy?.()
    host.remove()
  }
  return { playing, jump, stop }
}

/**
 * Le niveau de l'extrait (dB YouTube), ou null s'il est muet. À appeler dans un clic : le
 * navigateur demande alors le partage de l'onglet, et rejette (`NotAllowedError`) s'il est refusé.
 */
export async function measureLoudness(
  videoId: string,
  start: number,
  end?: number
): Promise<number | null> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      // La mesure ne s'entend pas
      suppressLocalAudioPlayback: true,
    },
    preferCurrentTab: true,
  } as DisplayMediaStreamOptions)
  const context = new AudioContext()
  let aside: ReturnType<typeof playAside> | undefined
  try {
    if (stream.getAudioTracks().length === 0) throw new Error('Onglet partagé sans son')
    // Le partage exige l'image, la mesure n'en a pas besoin
    stream.getVideoTracks().forEach((track) => track.stop())
    // L'écoute de la fiche se mêlerait à la mesure
    document
      .querySelectorAll('iframe')
      .forEach((frame) =>
        frame.contentWindow?.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*')
      )
    aside = playAside(videoId, start)
    await aside.playing
    await context.resume()

    // Pondération K : l'oreille entend moins les graves
    const shelf = new BiquadFilterNode(context, { type: 'highshelf', frequency: 1500, gain: 4 })
    const highpass = new BiquadFilterNode(context, { type: 'highpass', frequency: 38, Q: 0.5 })
    const splitter = context.createChannelSplitter(2)
    context.createMediaStreamSource(stream).connect(shelf).connect(highpass).connect(splitter)
    const channels = [0, 1].map((channel) => {
      const analyser = new AnalyserNode(context, { fftSize: 16384 })
      splitter.connect(analyser, channel)
      return analyser
    })
    const samples = new Float32Array(16384)
    const energies: number[] = []
    let heard = 0
    for (let passage = 0; passage < PASSAGES; passage++) {
      if (!(await aside.jump((passage + 0.5) / PASSAGES, end))) continue
      heard++
      for (let i = 0; i < BLOCKS_PER_PASSAGE; i++) {
        await wait(BLOCK_MS)
        let energy = 0
        for (const analyser of channels) {
          analyser.getFloatTimeDomainData(samples)
          energy += samples.reduce((sum, value) => sum + value * value, 0) / samples.length
        }
        energies.push(energy)
      }
    }
    // Une intro seule donnerait un niveau bien trop bas
    if (heard < MIN_PASSAGES) throw new Error(`Lecture bloquée (${heard} passages sur ${PASSAGES})`)
    return loudnessOfBlocks(energies)
  } finally {
    aside?.stop()
    stream.getTracks().forEach((track) => track.stop())
    void context.close()
  }
}
