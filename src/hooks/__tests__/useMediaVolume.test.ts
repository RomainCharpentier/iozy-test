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
