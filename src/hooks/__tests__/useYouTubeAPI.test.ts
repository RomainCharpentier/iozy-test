import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useYouTubeAPI } from '@/hooks/useYouTubeAPI'

it('YouTube bloqué : le lecteur de la question suivante l’apprend aussi', () => {
  const first = renderHook(() => useYouTubeAPI())
  // La question change pendant que le script charge encore
  first.unmount()
  const next = renderHook(() => useYouTubeAPI())
  expect(next.result.current.error).toBeNull()

  const script = document.querySelector<HTMLScriptElement>('script[src*="iframe_api"]')
  act(() => {
    script?.dispatchEvent(new Event('error'))
  })
  expect(next.result.current.error).not.toBeNull()
})
