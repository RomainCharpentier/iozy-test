import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useChatOpen } from '@/hooks/useChatOpen'

const screenIs = (roomy: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        matches: roomy,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )

describe('useChatOpen', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('grand écran : ouvert d’office, et fermé il le reste d’un écran à l’autre', () => {
    screenIs(true)
    const lobby = renderHook(() => useChatOpen())
    expect(lobby.result.current).toMatchObject({ docked: true, open: true })
    act(() => lobby.result.current.setOpen(false))
    expect(lobby.result.current.open).toBe(false)
    expect(renderHook(() => useChatOpen()).result.current.open).toBe(false)
  })

  it('petit écran : un tiroir fermé, qui ne change rien au choix du grand écran', () => {
    screenIs(false)
    const { result } = renderHook(() => useChatOpen())
    expect(result.current).toMatchObject({ docked: false, open: false })
    act(() => result.current.setOpen(true))
    act(() => result.current.setOpen(false))
    screenIs(true)
    expect(renderHook(() => useChatOpen()).result.current.open).toBe(true)
  })
})
