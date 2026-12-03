/**
 * Toast « mise à jour disponible » : un seul écouteur et un seul toast, et son bouton
 * ne recharge jamais en pleine partie.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { toastMock } = vi.hoisted(() => ({ toastMock: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastMock }))

import { UpdateNotification, UPDATE_TOAST_ID } from '@/components/common/UpdateNotification'
import { resetUpdateStateForTests, hasPendingUpdate } from '@/utils/serviceWorker'

/** Registration factice : le test déclenche lui-même updatefound et statechange */
function fakeRegistration() {
  const listeners = new Set<() => void>()
  const worker = Object.assign(new EventTarget(), {
    state: 'installing' as ServiceWorkerState,
    postMessage: vi.fn(),
  })
  const registration = {
    installing: worker,
    update: vi.fn(() => Promise.resolve()),
    addEventListener: vi.fn((_type: string, listener: () => void) => listeners.add(listener)),
    removeEventListener: vi.fn((_type: string, listener: () => void) => listeners.delete(listener)),
    /** Une nouvelle version est trouvée puis installée */
    announceUpdate() {
      for (const listener of [...listeners]) listener()
      worker.state = 'installed'
      worker.dispatchEvent(new Event('statechange'))
    },
    listenerCount: () => listeners.size,
  }
  return { registration, worker }
}

let fake: ReturnType<typeof fakeRegistration>

beforeEach(() => {
  vi.useFakeTimers()
  toastMock.mockClear()
  sessionStorage.clear()
  resetUpdateStateForTests()
  fake = fakeRegistration()
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      controller: {},
      getRegistration: () => Promise.resolve(fake.registration),
    },
  })
})

afterEach(() => {
  vi.useRealTimers()
  // @ts-expect-error nettoyage du faux service worker
  delete navigator.serviceWorker
})

async function renderAt(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <UpdateNotification />
    </MemoryRouter>
  )
  // getRegistration() est résolue
  await act(async () => {})
  return view
}

describe('UpdateNotification', () => {
  it('pose un seul écouteur, même après plusieurs vérifications périodiques', async () => {
    await renderAt('/')
    await act(async () => {
      vi.advanceTimersByTime(30 * 60 * 1000)
    })
    expect(fake.registration.update.mock.calls.length).toBeGreaterThan(1)
    expect(fake.registration.addEventListener).toHaveBeenCalledTimes(1)
    expect(fake.registration.listenerCount()).toBe(1)

    act(() => fake.registration.announceUpdate())
    expect(toastMock).toHaveBeenCalledTimes(1)
    expect(toastMock.mock.calls[0][1]).toMatchObject({ id: UPDATE_TOAST_ID })
  })

  it('retire son écouteur au démontage', async () => {
    const { unmount } = await renderAt('/')
    unmount()
    expect(fake.registration.listenerCount()).toBe(0)
  })

  it('« Mettre à jour » en pleine partie attend la sortie de /game', async () => {
    window.history.pushState({}, '', '/test/game')
    await renderAt('/game')
    act(() => fake.registration.announceUpdate())

    const { action } = toastMock.mock.calls[0][1]
    act(() => action.onClick())
    expect(fake.worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    // Pas de rechargement : la mise à jour est mise en attente
    expect(hasPendingUpdate()).toBe(true)
    window.history.pushState({}, '', '/')
  })
})
