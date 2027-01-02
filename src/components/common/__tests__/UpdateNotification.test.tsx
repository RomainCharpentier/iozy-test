/** « Une mise à jour est disponible » : quand le commit en ligne n'est plus celui de la page. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { toastMock, current } = vi.hoisted(() => ({
  toastMock: Object.assign(vi.fn(), { dismiss: vi.fn() }),
  current: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: toastMock }))
vi.mock('@/api', () => ({ versionApi: { current } }))

import { UpdateNotification, UPDATE_TOAST_ID } from '@/components/common/UpdateNotification'
import { checkSiteVersion, resetSiteVersionForTests } from '@/services/versionService'

const online = (version: string | null, commit: string | null) =>
  current.mockResolvedValue({ version, commit })
const comeBack = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))

async function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <UpdateNotification />
    </MemoryRouter>
  )
  await act(async () => {})
}

beforeEach(() => {
  vi.useFakeTimers()
  toastMock.mockClear()
  current.mockReset()
  resetSiteVersionForTests()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('UpdateNotification', () => {
  it('même commit : rien, même quand le numéro arrive après coup', async () => {
    online(null, 'aaa')
    await renderAt('/')
    online('1.0.303', 'aaa')
    await comeBack()
    expect(toastMock).not.toHaveBeenCalled()
  })

  it('nouveau commit : prévient au retour sur l’onglet comme au bout de 5 minutes', async () => {
    online('1.0.302', 'aaa')
    await renderAt('/')
    online('1.0.303', 'bbb')
    await comeBack()
    expect(toastMock).toHaveBeenCalledTimes(1)
    expect(toastMock.mock.calls[0][1]).toMatchObject({ id: UPDATE_TOAST_ID })
    await act(async () => void vi.advanceTimersByTime(5 * 60 * 1000))
    expect(toastMock).toHaveBeenCalledTimes(2)
  })

  it.each(['/salon/K7QF2M', '/ecran'])('jamais dérangé sur %s', async (path) => {
    online('1.0.302', 'aaa')
    await checkSiteVersion()
    online('1.0.303', 'bbb')
    await renderAt(path)
    await comeBack()
    expect(toastMock).not.toHaveBeenCalled()
  })

  it('page sortie du cache après une mise en ligne : prévient dès le premier écran', async () => {
    document.head.innerHTML = '<meta name="iozytest-commit" content="aaa">'
    resetSiteVersionForTests()
    document.head.innerHTML = ''
    online('1.0.303', 'bbb')
    await renderAt('/')
    expect(toastMock).toHaveBeenCalledTimes(1)
  })

  it('serveur injoignable : rien', async () => {
    online('1.0.302', 'aaa')
    await renderAt('/')
    current.mockRejectedValue(new Error('hors ligne'))
    await comeBack()
    expect(toastMock).not.toHaveBeenCalled()
  })
})
