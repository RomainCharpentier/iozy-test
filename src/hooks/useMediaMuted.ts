import { useSyncExternalStore } from 'react'
import { settingsService } from '@/services/settingsService'

// Un seul état pour toute l'app : le bouton de l'en-tête et les lecteurs le suivent
const listeners = new Set<() => void>()

const read = () => settingsService.getSetting('mediaMuted')

export function toggleMediaMuted(): void {
  settingsService.updateSetting('mediaMuted', !read())
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Son des extraits (YouTube, audio, vidéo) coupé ou non, localement.
 * Le choix est mémorisé dans les réglages (settingsService) pour les parties suivantes.
 * N'affecte pas les effets sonores de l'interface (soundManager / soundEnabled).
 */
export function useMediaMuted(): boolean {
  return useSyncExternalStore(subscribe, read, read)
}
