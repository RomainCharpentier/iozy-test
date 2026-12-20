import { useSyncExternalStore } from 'react'
import { settingsService } from '@/services/settingsService'

// Volume des extraits (0-100), propre à l'appareil : tous les lecteurs suivent la barre en direct
const listeners = new Set<() => void>()

export function setMediaVolume(volume: number): void {
  settingsService.updateSetting('mediaVolume', Math.max(0, Math.min(100, Math.round(volume))))
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = () => settingsService.getSetting('mediaVolume')

export function useMediaVolume(): number {
  return useSyncExternalStore(subscribe, read, read)
}
