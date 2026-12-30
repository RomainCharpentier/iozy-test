import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'
import { settingsService } from '@/services/settingsService'

describe('useMediaVolume', () => {
  it('suit la barre en direct, borné entre 0 et 100, et le retient', () => {
    const { result } = renderHook(() => useMediaVolume())
    act(() => setMediaVolume(35))
    expect(result.current).toBe(35)
    act(() => setMediaVolume(150))
    expect(result.current).toBe(100)
    act(() => setMediaVolume(-4))
    expect(settingsService.getSetting('mediaVolume')).toBe(0)
  })
})

describe('extractGain', () => {
  it('le réglage de l’éditeur passe devant la mesure', async () => {
    const { extractGain, loudnessGain } = await import('@/hooks/useMediaVolume')
    expect(extractGain({ loudness: 3, volume: 40 })).toBe(0.4)
    expect(extractGain({ loudness: 3 })).toBe(loudnessGain(3))
  })
})

describe('loudnessGain', () => {
  it('baisse un extrait fort jusqu’au niveau visé, laisse un faible tel quel', async () => {
    const { loudnessGain, LOUDNESS_TARGET_DB } = await import('@/hooks/useMediaVolume')
    expect(loudnessGain(undefined)).toBeCloseTo(loudnessGain(0)) // sans mesure : un extrait courant
    expect(loudnessGain(-12)).toBe(1)
    expect(loudnessGain(LOUDNESS_TARGET_DB)).toBeCloseTo(1)
    expect(loudnessGain(8)).toBeCloseTo(loudnessGain(0)) // YouTube l'a déjà ramené à 0 dB
    expect(loudnessGain(0)).toBeCloseTo(10 ** (LOUDNESS_TARGET_DB / 20))
  })
})
