import { beforeEach, vi } from 'vitest'
import { ignoringStaleBuild, reloadOnStaleBuild } from '@/utils/staleBuild'

const reload = vi.fn()
reloadOnStaleBuild(reload)
const fail = () => window.dispatchEvent(new Event('vite:preloadError'))

beforeEach(() => {
  sessionStorage.clear()
  reload.mockClear()
})

it('un fichier disparu recharge la page, une seule fois par minute', () => {
  vi.useFakeTimers({ now: 1_000_000 })
  fail()
  fail()
  expect(reload).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(60_001)
  fail()
  expect(reload).toHaveBeenCalledTimes(2)
  vi.useRealTimers()
})

it('hors ligne, ou pour une page chargée d’avance, rien ne se recharge', async () => {
  await ignoringStaleBuild(async () => void fail())
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  fail()
  expect(reload).not.toHaveBeenCalled()
  online.mockRestore()
  fail()
  expect(reload).toHaveBeenCalledTimes(1)
})
