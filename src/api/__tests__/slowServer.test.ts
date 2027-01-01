import { afterEach, expect, it, vi } from 'vitest'
import { apiRequest, isServerSlow } from '@/api/client'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('une lecture sans réponse après 5 s se dit, jusqu’à la réponse ; une écriture, jamais', async () => {
  vi.useFakeTimers()
  let answer = (_: Response) => {}
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((ok) => (answer = ok)))

  const read = apiRequest('/api/lent')
  await vi.advanceTimersByTimeAsync(4999)
  expect(isServerSlow()).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(isServerSlow()).toBe(true)
  answer(new Response('{}'))
  await read
  expect(isServerSlow()).toBe(false)

  const write = apiRequest('/api/lent', { method: 'POST' })
  await vi.advanceTimersByTimeAsync(60_000)
  expect(isServerSlow()).toBe(false)
  answer(new Response('{}'))
  await write
})
