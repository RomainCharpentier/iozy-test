import { describe, it, expect, afterEach } from 'vitest'
import { settingsService } from '@/services/settingsService'
import { AVATAR_CHOICES, DEFAULT_AVATAR, getLocalPlayerAvatar } from '@/utils/playerAvatar'

describe('playerAvatar', () => {
  describe('getLocalPlayerAvatar', () => {
    afterEach(() => settingsService.resetSettings())

    it("envoie l'avatar par défaut si rien n'est choisi", () => {
      settingsService.resetSettings()
      expect(getLocalPlayerAvatar()).toBe(DEFAULT_AVATAR)
    })

    it("envoie l'avatar choisi dans les réglages", () => {
      settingsService.updateSetting('avatar', '🦊')
      expect(getLocalPlayerAvatar()).toBe('🦊')
    })

    it('ignore un avatar stocké qui ne fait pas partie des choix', () => {
      settingsService.updateSetting('avatar', 'pas un avatar')
      expect(getLocalPlayerAvatar()).toBe(DEFAULT_AVATAR)
    })
  })

  it('propose des avatars uniques, courts, avec le défaut en premier', () => {
    const emojis = AVATAR_CHOICES.map((choice) => choice.emoji)
    expect(emojis[0]).toBe(DEFAULT_AVATAR)
    expect(new Set(emojis).size).toBe(emojis.length)
    // Le serveur refuse un avatar de plus de 16 unités (AVATAR_MAX)
    for (const emoji of emojis) expect(emoji.length).toBeLessThanOrEqual(16)
  })
})
