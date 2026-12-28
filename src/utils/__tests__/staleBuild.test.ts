import { vi } from 'vitest'
import { reloadOnStaleBuild } from '@/utils/staleBuild'

it('un fichier disparu recharge la page, une seule fois par minute', () => {
  vi.useFakeTimers({ now: 1_000_000 })
  sessionStorage.clear()
  const reload = vi.fn()
  reloadOnStaleBuild(reload)
  const fail = () => window.dispatchEvent(new Event('vite:preloadError'))
  fail()
  fail()
  expect(reload).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(60_001)
  fail()
  expect(reload).toHaveBeenCalledTimes(2)
  vi.useRealTimers()
})
