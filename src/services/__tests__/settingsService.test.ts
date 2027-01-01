/**
 * Les réglages son enregistrés s'appliquent dès le démarrage,
 * sans passer par la page /settings.
 */
const SETTINGS_KEY = 'blindtest-settings'

async function loadFresh() {
  vi.resetModules()
  const { soundManager } = await import('@/utils/sounds')
  const { settingsService } = await import('@/services/settingsService')
  return { soundManager, settingsService }
}

describe('settingsService et le son', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('coupe le son au démarrage si le joueur l’a coupé', async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ soundEnabled: false, soundVolume: 30 }))

    const { soundManager } = await loadFresh()

    expect(soundManager.isEnabled()).toBe(false)
    expect(soundManager.getVolume()).toBe(30)
  })

  it('garde le son actif à 70 % sans réglage enregistré', async () => {
    const { soundManager } = await loadFresh()

    expect(soundManager.isEnabled()).toBe(true)
    expect(soundManager.getVolume()).toBe(70)
  })

  it('applique aussitôt un changement et la réinitialisation', async () => {
    const { soundManager, settingsService } = await loadFresh()

    settingsService.updateSetting('soundEnabled', false)
    settingsService.updateSetting('soundVolume', 15)
    expect(soundManager.isEnabled()).toBe(false)
    expect(soundManager.getVolume()).toBe(15)

    settingsService.resetSettings()
    expect(soundManager.isEnabled()).toBe(true)
    expect(soundManager.getVolume()).toBe(70)
  })
})

describe('settingsService et l’affichage', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('« Auto » suit l’appareil, même quand il change page ouverte', async () => {
    let light = true
    let changed = () => {}
    vi.spyOn(window, 'matchMedia').mockImplementation(
      () =>
        ({
          get matches() {
            return light
          },
          addEventListener: (_: string, listener: () => void) => (changed = listener),
        }) as unknown as MediaQueryList
    )
    const { settingsService } = await loadFresh()
    const { classList } = document.documentElement
    expect(classList.contains('dark-theme')).toBe(true)

    settingsService.updateSetting('theme', 'auto')
    expect(classList.contains('light-theme')).toBe(true)
    light = false
    changed()
    expect(classList.contains('light-theme')).toBe(false)
    expect(classList.contains('dark-theme')).toBe(true)
  })

  it('« Animations » coupé se retient et se pose sur la page', async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ animations: false }))
    const { settingsService } = await loadFresh()
    expect(document.documentElement.classList.contains('still')).toBe(true)
    settingsService.updateSetting('animations', true)
    expect(document.documentElement.classList.contains('still')).toBe(false)
  })
})
