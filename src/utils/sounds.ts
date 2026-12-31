// Les bruitages de l'app, composés avec l'API Web Audio : aucun fichier à charger.
// Une famille par contexte : les gestes du site sont des notes brèves et feutrées, le salon est
// rond, la manche est franche, les paquets scintillent. Tout est dans la même gamme (do majeur),
// sauf ce qui rate.

/** Une note, ou un souffle (`noise`), qui glisse de `f` à `to` (Hz) ; temps en secondes */
interface Voice {
  f: number
  to?: number
  at?: number
  len: number
  vol: number
  type?: OscillatorType | 'noise'
  /** Enfle jusqu'à cette part de sa durée au lieu de frapper (0 à 1) */
  swell?: number
}

const G3 = 196
const C4 = 261.63
const E4 = 329.63
const G4 = 392
const A4 = 440
const C5 = 523.25
const D5 = 587.33
const E5 = 659.25
const G5 = 783.99
const A5 = 880
const B5 = 987.77
const C6 = 1046.5
const D6 = 1174.66
const E6 = 1318.51
const G6 = 1567.98
const C7 = 2093

/** Des notes à la suite, une toutes les `step` secondes */
const run = (
  notes: number[],
  step: number,
  len: number,
  vol: number,
  type: OscillatorType = 'sine',
  at = 0
): Voice[] => notes.map((f, i) => ({ f, at: at + i * step, len, vol, type }))

/** Une note qui monte sans frapper, de plus en plus fort */
const rise = (
  f: number,
  to: number,
  len: number,
  vol: number,
  type: OscillatorType = 'sine',
  swell = 0.9
): Voice => ({ f, to, len, vol, type, swell })

/** Un souffle : la page qui passe, le sachet qui se déchire */
const air = (f: number, to: number, len: number, vol: number, at = 0): Voice => ({
  f,
  to,
  at,
  len,
  vol,
  type: 'noise',
  swell: 0.5,
})

const SOUNDS = {
  // Les gestes du site
  tap: run([E5], 0, 0.09, 0.09, 'triangle'),
  nav: run([C5, G5], 0.055, 0.09, 0.09, 'triangle'),
  back: run([G5, C5], 0.055, 0.09, 0.09, 'triangle'),
  pick: run([G5, B5], 0.03, 0.07, 0.08, 'triangle'),
  on: run([D5, A5], 0.055, 0.09, 0.09, 'triangle'),
  off: run([D5, A4], 0.055, 0.09, 0.09, 'triangle'),
  open: [{ f: G4, to: G5, len: 0.14, vol: 0.12 }, air(600, 2400, 0.12, 0.05)],
  close: [{ f: G5, to: G4, len: 0.12, vol: 0.1 }, air(2000, 500, 0.1, 0.04)],
  confirm: run([G5, C6], 0.07, 0.14, 0.1, 'triangle'),
  notch: run([E6], 0, 0.035, 0.05, 'triangle'),
  leave: run([E5, C5, G4], 0.075, 0.16, 0.11),
  delete: [{ f: 260, to: 95, len: 0.18, vol: 0.2, type: 'triangle' }, air(1200, 250, 0.16, 0.12)],

  // Ce que l'app répond
  saved: run([E5, B5], 0.08, 0.24, 0.12),
  copied: run([G6, G6], 0.075, 0.05, 0.07, 'triangle'),
  error: run([311.13, 233.08], 0.11, 0.18, 0.17, 'triangle'),

  // Le salon
  enter: [rise(G4, G5, 0.26, 0.12, 'sine', 0.5), air(300, 2600, 0.3, 0.1)],
  welcome: [...run([C4, G4, C5, E5], 0.07, 0.5, 0.11), ...run([G5], 0, 0.6, 0.1, 'sine', 0.28)],
  join: run([G5, C6], 0.1, 0.22, 0.13),
  part: run([C6, G5], 0.1, 0.2, 0.08),
  send: [{ f: C5, to: C6, len: 0.1, vol: 0.12 }, air(900, 3200, 0.1, 0.05)],
  chat: [
    { f: A5, to: D6, len: 0.07, vol: 0.13 },
    { f: D6, to: G6, at: 0.08, len: 0.08, vol: 0.11 },
  ],
  dance: [
    ...run([C5, C5, G5], 0.13, 0.12, 0.11, 'triangle'),
    ...run([E5, C6], 0.09, 0.14, 0.11, 'triangle', 0.36),
  ],
  launch: [air(300, 4200, 0.45, 0.12), ...run([C5, E5, G5, C6], 0.09, 0.24, 0.18, 'triangle')],

  // La manche
  next: [air(500, 1900, 0.22, 0.1), ...run([D5], 0, 0.12, 0.08, 'sine', 0.1)],
  special: run([E5, 932.33, E6, 932.33, E6], 0.08, 0.22, 0.13, 'triangle'),
  go: [...run([G5], 0, 0.09, 0.2, 'triangle'), ...run([C6], 0, 0.32, 0.22, 'triangle', 0.1)],
  tick: run([C6], 0, 0.05, 0.13, 'triangle'),
  timeUp: run([G4, G4, 311.13], 0.13, 0.26, 0.24, 'triangle'),
  miss: [{ f: 300, to: 190, len: 0.16, vol: 0.24, type: 'triangle' }],
  right: [...run([C5, E5, G5], 0.08, 0.2, 0.22), ...run([C6], 0, 0.4, 0.2, 'sine', 0.24)],
  first: [
    ...run([C5, E5, G5], 0.06, 0.16, 0.2),
    ...run([C6], 0, 0.45, 0.2, 'sine', 0.18),
    ...run([E6, G6, C7], 0.06, 0.18, 0.07, 'triangle', 0.26),
  ],
  streak: [
    air(350, 3600, 0.5, 0.16),
    ...run([C5, E5, G5, C6, E6], 0.065, 0.2, 0.17, 'triangle', 0.08),
    ...run([G6], 0, 0.4, 0.1, 'triangle', 0.4),
  ],
  wrong: [
    { f: E4, len: 0.2, vol: 0.24, type: 'triangle' },
    { f: 246.94, to: 207.65, at: 0.15, len: 0.36, vol: 0.24, type: 'triangle' },
  ],
  // Deux battements, puis la vie qui tombe
  life: [
    { f: 210, to: 120, len: 0.12, vol: 0.32 },
    { f: 210, to: 120, at: 0.17, len: 0.14, vol: 0.32 },
    { f: E5, to: E4, at: 0.36, len: 0.38, vol: 0.16 },
  ],
  out: [
    ...run([G4, 369.99, 349.23], 0.17, 0.2, 0.2, 'triangle'),
    { f: E4, to: 246.94, at: 0.51, len: 0.6, vol: 0.22, type: 'triangle' },
  ],
  reveal: run([G4, 493.88, D5, G5], 0.08, 0.2, 0.18),
  turn: [
    ...run([A5, A5], 0.1, 0.09, 0.14, 'triangle'),
    ...run([D6], 0, 0.3, 0.15, 'triangle', 0.2),
  ],
  pause: run([E5, A4], 0.14, 0.26, 0.15),
  resume: run([A4, E5], 0.14, 0.26, 0.15),

  // La fin de partie
  podium: [...run([G4, C5, E5], 0.12, 0.28, 0.16), ...run([C5, G5], 0, 0.7, 0.13, 'sine', 0.38)],
  victory: [
    ...run([G4, C5, E5, G5], 0.11, 0.18, 0.18, 'triangle'),
    ...run([E5], 0, 0.16, 0.18, 'triangle', 0.52),
    ...run([C5, E5, G5, C6], 0, 1, 0.1, 'triangle', 0.66),
    ...run([E6, G6, C7], 0.08, 0.3, 0.05, 'triangle', 0.74),
  ],
  level: [
    ...run([C5, D5, E5, G5, A5, C6], 0.055, 0.14, 0.15, 'triangle'),
    ...run([E5, G5, C6], 0, 0.7, 0.1, 'sine', 0.36),
  ],
  achievement: [
    ...run([B5], 0, 0.09, 0.14, 'triangle'),
    ...run([E6], 0, 0.55, 0.14, 'triangle', 0.09),
  ],

  // Les paquets : le suspense dure autant que celui de la carte (`CHARGE_MS`)
  tear: [air(900, 5200, 0.55, 0.22), air(3000, 700, 0.4, 0.1, 0.5)],
  'charge-rare': [rise(C4, C5, 0.45, 0.12), air(400, 2000, 0.45, 0.05)],
  'charge-legendaire': [
    rise(C4, C6, 1.1, 0.13),
    rise(G3, G5, 1.1, 0.09, 'triangle'),
    air(300, 3500, 1.1, 0.08),
  ],
  'charge-mythique': [
    rise(G3, G5, 1.5, 0.13),
    rise(C4, C6, 1.5, 0.11, 'triangle'),
    rise(E4, E6, 1.5, 0.07, 'triangle'),
    air(250, 5000, 1.5, 0.1),
  ],
  'flip-commune': [air(1800, 700, 0.12, 0.1), ...run([G5], 0, 0.16, 0.12, 'triangle', 0.05)],
  'flip-rare': [
    air(1800, 700, 0.12, 0.1),
    ...run([G5, C6, E6], 0.07, 0.28, 0.14, 'triangle', 0.05),
  ],
  'flip-legendaire': [
    air(2500, 600, 0.25, 0.14),
    ...run([C5, E5, G5, C6], 0, 0.9, 0.09, 'triangle', 0.05),
    ...run([E6, G6, C7], 0.09, 0.35, 0.08, 'triangle', 0.18),
  ],
  'flip-mythique': [
    air(4000, 400, 0.5, 0.18),
    ...run([C4, G4, C5, E5, G5], 0, 1.4, 0.09, 'triangle', 0.05),
    ...run([C6, E6, G6, C7, G6, C7], 0.09, 0.4, 0.08, 'triangle', 0.2),
  ],
  shards: run([C7, 1760, 2349.32, 1975.53], 0.05, 0.14, 0.06, 'triangle'),
  buy: [
    ...run([C7, C7], 0.06, 0.06, 0.06, 'triangle'),
    ...run([C6, G6], 0.09, 0.3, 0.12, 'triangle', 0.13),
  ],
  wear: [air(2600, 700, 0.18, 0.12), ...run([D5, G5], 0.06, 0.16, 0.12, 'sine', 0.06)],
} satisfies Record<string, Voice[]>

export type SoundName = keyof typeof SOUNDS
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[]

/** « Tu entends ? » (A-14) : deux secondes de notes */
const CHECK = run([G4, C5, E5, G5, E5, G5, C6, C6], 0.25, 0.25, 0.22)

/** Le même son, deux fois de suite : le second est de trop */
const REPEAT_MS = 250
/** Un autre son vient de partir : un geste ne le recouvre pas */
const QUIET_MS = 100

/** Ancien Safari : AudioContext préfixé */
const audioContextClass = (): typeof AudioContext | undefined =>
  window.AudioContext ??
  (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

class SoundManager {
  private audioContext: AudioContext | null = null
  private noise: AudioBuffer | null = null
  private enabled: boolean = true
  private volume: number = 0.7 // 0-1 (70% par défaut)
  private lastPlayedAt: Partial<Record<SoundName, number>> = {}
  private lastSoundAt = -Infinity

  private getAudioContext(): AudioContext | null {
    if (!this.audioContext) {
      const Context = audioContextClass()
      // Avant le premier geste, le navigateur le garderait muet : les sons s'y entasseraient
      if (!Context || navigator.userActivation?.hasBeenActive === false) return null
      this.audioContext = new Context()
    }
    if (this.audioContext.state === 'suspended') void this.audioContext.resume()
    return this.audioContext
  }

  /** Une seconde et demie de bruit blanc, tirée une fois */
  private noiseOf(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    return this.noise
  }

  private playVoice(ctx: AudioContext, voice: Voice, volume: number, delay: number) {
    const { f, to, at = 0, len, vol, type = 'sine', swell } = voice
    const start = ctx.currentTime + delay + at
    const end = start + len
    const gain = ctx.createGain()
    let source: AudioScheduledSourceNode
    let pitch: AudioParam
    if (type === 'noise') {
      const noise = ctx.createBufferSource()
      noise.buffer = this.noiseOf(ctx)
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      noise.connect(filter)
      filter.connect(gain)
      source = noise
      pitch = filter.frequency
    } else {
      const oscillator = ctx.createOscillator()
      oscillator.type = type
      oscillator.connect(gain)
      source = oscillator
      pitch = oscillator.frequency
    }
    pitch.setValueAtTime(f, start)
    if (to) pitch.exponentialRampToValueAtTime(to, end)
    // Une attaque de quelques millisecondes au moins : sans elle, le haut-parleur claque
    const attack = swell ? len * swell : 0.006
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.linearRampToValueAtTime(Math.max(vol * volume, 0.0001), start + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    gain.connect(ctx.destination)
    source.start(start)
    source.stop(end + 0.01)
  }

  /** Le son d'une action ou d'un événement ; `delay` (s) le fait attendre la fin d'un autre */
  play(name: SoundName, delay = 0) {
    const now = performance.now()
    if (!this.enabled || now - (this.lastPlayedAt[name] ?? -Infinity) < REPEAT_MS) return
    const ctx = this.getAudioContext()
    if (!ctx) return
    this.lastPlayedAt[name] = now
    this.lastSoundAt = now
    for (const voice of SOUNDS[name]) this.playVoice(ctx, voice, this.volume, delay)
  }

  /** Le son d'un geste : muet si un autre vient de partir (un même clic n'en joue qu'un) */
  playIfQuiet(name: SoundName) {
    if (performance.now() - this.lastSoundAt >= QUIET_MS) this.play(name)
  }

  /**
   * « Tu entends ? » (A-14) : joué même si les effets sont coupés (c'est un test). Appelé sur
   * un geste : il débloque aussi l'audio du navigateur. Faux si le navigateur n'a pas d'audio.
   */
  playSoundCheck(): boolean {
    const ctx = this.getAudioContext()
    if (!ctx) return false
    this.lastSoundAt = performance.now()
    for (const voice of CHECK) this.playVoice(ctx, voice, Math.max(this.volume, 0.4), 0)
    return true
  }

  // Activer/désactiver les sons
  setEnabled(enabled: boolean) {
    this.enabled = enabled
  }

  isEnabled(): boolean {
    return this.enabled
  }

  // Définir le volume (0-100)
  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume / 100))
  }

  // Obtenir le volume (0-100)
  getVolume(): number {
    return Math.round(this.volume * 100)
  }
}

// Instance singleton
export const soundManager = new SoundManager()
