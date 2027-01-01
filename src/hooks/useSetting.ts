import { useSyncExternalStore } from 'react'
import { settingsService, type UserSettings } from '@/services/settingsService'

/** Un réglage de l'appareil, suivi en direct partout où il se montre */
export function useSetting<K extends keyof UserSettings>(key: K): UserSettings[K] {
  const read = () => settingsService.getSetting(key)
  return useSyncExternalStore(settingsService.subscribe, read, read)
}
