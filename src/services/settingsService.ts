// Service pour gérer les préférences utilisateur (localStorage)

import { soundManager } from '@/utils/sounds'

export interface UserSettings {
  // Compte
  username: string
  // Le nom vient du compte Iozy (voir lib/account) : il part avec la session.
  usernameFromAccount: boolean
  // Ancien avatar emoji (voir utils/playerAvatar) : gardé pour les anciens serveurs
  avatar: string

  // Son
  soundEnabled: boolean
  soundVolume: number // 0-100
  mediaMuted: boolean // Son des extraits (YouTube, audio, vidéo) coupé localement pendant la partie
  mediaVolume: number // 0-100, volume des extraits sur cet appareil (barre de la partie)
  chatSound: boolean // Un message d'un autre joueur s'entend
  tickSound: boolean // Le chrono s'entend dans les dernières secondes

  // Interface
  theme: 'dark' | 'light' | 'auto' // auto : celui de l'appareil
  animations: boolean

  // Partie : le format choisi sur l'accueil (DR-14), retenu sur l'appareil
  gameFormat: string
}

/** Ce que « Réglages d'origine » remet : jamais le nom, ni le format de partie */
export const ORIGINAL_PREFERENCES = {
  soundEnabled: true,
  soundVolume: 70,
  mediaMuted: false,
  mediaVolume: 60,
  chatSound: true,
  tickSound: true,
  theme: 'dark',
  animations: true,
} satisfies Partial<UserSettings>

export const THEMES = [
  { id: 'dark', label: 'Sombre' },
  { id: 'light', label: 'Clair' },
  { id: 'auto', label: 'Auto' },
] as const

const DEFAULT_SETTINGS: UserSettings = {
  username: '',
  usernameFromAccount: false,
  avatar: '',
  gameFormat: 'soiree',
  ...ORIGINAL_PREFERENCES,
}

const LIGHT_DEVICE = '(prefers-color-scheme: light)'

const SETTINGS_KEY = 'blindtest-settings'

class SettingsService {
  private settings: UserSettings = { ...DEFAULT_SETTINGS }
  private listeners = new Set<() => void>()

  constructor() {
    this.loadSettings()
  }

  // Charger les settings depuis localStorage
  loadSettings(): UserSettings {
    try {
      const stored = localStorage.getItem(SETTINGS_KEY)
      if (stored) {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) }
      }
    } catch (error) {
      console.error('Erreur lors du chargement des settings:', error)
      this.settings = { ...DEFAULT_SETTINGS }
    }
    return this.settings
  }

  // Sauvegarder les settings dans localStorage
  saveSettings(settings: Partial<UserSettings>): void {
    this.settings = { ...this.settings, ...settings }
    // Même si le stockage est refusé : le réglage vaut pour cette visite
    this.applySettings()
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings))
    } catch (error) {
      console.error('Erreur lors de la sauvegarde des settings:', error)
    }
  }

  /** Prévient à chaque changement (voir `hooks/useSetting`) ; rend de quoi se désabonner */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  // Obtenir les settings actuels
  getSettings(): UserSettings {
    return { ...this.settings }
  }

  // Obtenir une valeur spécifique
  getSetting<K extends keyof UserSettings>(key: K): UserSettings[K] {
    return this.settings[key]
  }

  // Mettre à jour une valeur spécifique
  updateSetting<K extends keyof UserSettings>(key: K, value: UserSettings[K]): void {
    this.saveSettings({ [key]: value })
  }

  // Réinitialiser les settings
  resetSettings(): void {
    this.settings = { ...DEFAULT_SETTINGS }
    localStorage.removeItem(SETTINGS_KEY)
    this.applySettings()
  }

  // Appliquer les settings à l'application
  private applySettings(): void {
    // Appliquer le son dès le démarrage, pas seulement à l'ouverture de /settings
    soundManager.setEnabled(this.settings.soundEnabled)
    soundManager.setVolume(this.settings.soundVolume)

    // Appliquer le thème
    const { theme, animations } = this.settings
    const light =
      theme === 'auto' ? window.matchMedia?.(LIGHT_DEVICE).matches === true : theme === 'light'
    const { classList } = document.documentElement
    classList.toggle('light-theme', light)
    classList.toggle('dark-theme', !light)
    // Même effet que « réduire les animations » sur l'appareil (styles/charte.css)
    classList.toggle('still', !animations)

    this.listeners.forEach((listener) => listener())
  }

  // Initialiser les settings au démarrage
  init(): void {
    this.loadSettings()
    this.applySettings()
    // En « Auto », l'appareil peut passer au sombre le soir, page ouverte
    window.matchMedia?.(LIGHT_DEVICE).addEventListener?.('change', () => this.applySettings())
  }
}

// Instance singleton
export const settingsService = new SettingsService()

// Initialiser au chargement
if (typeof window !== 'undefined') {
  settingsService.init()
}
