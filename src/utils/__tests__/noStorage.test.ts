import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** Stockage refusé (navigation privée stricte) : l'identité tient au moins le temps de la visite */
beforeEach(() => {
  vi.resetModules()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const method of ['getItem', 'setItem'] as const)
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('refusé')
    })
})
afterEach(() => vi.restoreAllMocks())

it('le joueur garde le même identifiant, le même secret et le jeton de son salon', async () => {
  const { getPlayerId } = await import('@/utils/playerId')
  const { getDeviceSecret } = await import('@/utils/deviceSecret')
  const { getSessionToken, setSessionToken } = await import('@/utils/sessionToken')
  expect(getPlayerId()).toBe(getPlayerId())
  expect(getDeviceSecret()).toBe(getDeviceSecret())
  setSessionToken('ABCD', 'jeton')
  expect(getSessionToken('ABCD')).toBe('jeton')
  expect(getSessionToken('EFGH')).toBeUndefined()
})

it('un réglage s’applique même s’il ne peut pas s’enregistrer', async () => {
  const { settingsService } = await import('@/services/settingsService')
  settingsService.updateSetting('theme', 'light')
  expect(document.documentElement.classList.contains('light-theme')).toBe(true)
})
