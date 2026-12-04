import { settingsService } from '@/services/settingsService'
import type { CharacterSpec } from '@/components/character/parts'

/**
 * Le personnage composé sur cet appareil, sans compte : envoyé à l'entrée d'un salon
 * (`playerCharacter`), où le serveur ne garde que les pièces libres. Avec un compte,
 * c'est celui du compte qui compte. undefined = rien de composé (personnage tiré de l'id).
 */
export function getLocalCharacter(): CharacterSpec | undefined {
  return settingsService.getSetting('character') ?? undefined
}

export function saveLocalCharacter(spec: CharacterSpec): void {
  settingsService.updateSetting('character', spec)
}
