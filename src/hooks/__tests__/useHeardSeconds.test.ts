import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useHeardSeconds } from '@/hooks/useHeardSeconds'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

it('compte depuis le vrai départ du son, sans la pause, et repart à zéro au nouvel extrait', () => {
  const { result, rerender } = renderHook(({ key, paused }) => useHeardSeconds(key, paused), {
    initialProps: { key: 'q1', paused: false },
  })
  const heard = (props: { key: string; paused: boolean }) => {
    rerender(props)
    return result.current.heard
  }
  vi.advanceTimersByTime(2000)
  expect(heard({ key: 'q1', paused: false })).toBe(0)

  result.current.markSound()
  vi.advanceTimersByTime(300)
  expect(heard({ key: 'q1', paused: true })).toBe(0.3)
  vi.advanceTimersByTime(10_000)
  expect(heard({ key: 'q1', paused: true })).toBe(0.3)
  expect(heard({ key: 'q1', paused: false })).toBe(0.3)
  vi.advanceTimersByTime(500)
  // Un second « départ » annoncé (reprise du lecteur) ne remet pas à zéro
  result.current.markSound()
  expect(heard({ key: 'q1', paused: false })).toBe(0.8)

  expect(heard({ key: 'q2', paused: false })).toBe(0)
})
