import { useSetting } from '@/hooks/useSetting'
import { settingsService } from '@/services/settingsService'

export function toggleMediaMuted(): void {
  settingsService.updateSetting('mediaMuted', !settingsService.getSetting('mediaMuted'))
}

/**
 * Son des extraits (YouTube, audio, vidéo) coupé ou non, localement.
 * Le choix est mémorisé dans les réglages (settingsService) pour les parties suivantes.
 * N'affecte pas les effets sonores de l'interface (soundManager / soundEnabled).
 */
export function useMediaMuted(): boolean {
  return useSetting('mediaMuted')
}
