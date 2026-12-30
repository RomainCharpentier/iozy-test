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

// Niveau visé (dB YouTube) : un extrait plus fort est baissé d'autant, un plus faible joue tel quel
export const LOUDNESS_TARGET_DB = -4

/**
 * Facteur de volume d'un extrait d'après son niveau mesuré par YouTube.
 * YouTube ramène déjà à 0 dB ce qui le dépasse : le niveau joué est min(mesure, 0).
 * Sans mesure, l'extrait est pris pour un extrait courant (0 dB, la moitié de la banque).
 */
export function loudnessGain(loudness?: number): number {
  const measured = typeof loudness === 'number' && Number.isFinite(loudness) ? loudness : 0
  return Math.min(1, 10 ** ((LOUDNESS_TARGET_DB - Math.min(measured, 0)) / 20))
}

/** Facteur de volume d'un extrait : le réglage de l'éditeur, sinon d'après sa mesure */
export const extractGain = (extract: { loudness?: number; volume?: number }): number =>
  extract.volume === undefined ? loudnessGain(extract.loudness) : extract.volume / 100

export function useMediaVolume(): number {
  return useSyncExternalStore(subscribe, read, read)
}
