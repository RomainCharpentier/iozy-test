/**
 * Compte et préférences : le socket suit la connexion (le serveur lit le cookie à la poignée
 * de main), et une préférence cliquée n'écrase jamais celles qu'on n'a pas pu lire.
 */
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'

const mocks = vi.hoisted(() => ({
  reconnectSocket: vi.fn(),
  prefs: vi.fn(),
  savePrefs: vi.fn(),
  account: null as null | { pseudo: string; avatar: string; createdAt: string },
  answer: null as null | Promise<unknown>,
}))
vi.mock('@/utils/socket', () => ({ reconnectSocket: mocks.reconnectSocket }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
vi.mock('@/api/account', async (original) => ({
  ...(await original<object>()),
  accountApi: {
    me: async () => {
      await mocks.answer
      return { account: mocks.account }
    },
    login: async () => ({ account: LEA }),
    logout: async () => ({}),
    prefs: mocks.prefs,
    savePrefs: mocks.savePrefs,
  },
}))

import { AccountProvider, useAccount, useAccountActions } from '@/lib/account/GameAccount'
import { forgetPrefs, usePrefs } from '@/lib/account/usePrefs'
import { useKept } from '@/hooks/useKept'

const LEA = { pseudo: 'Léa', avatar: '🎸', createdAt: 'x' }
const SAVED = { favoriteThemes: ['films'], gameTypes: [] }
const wrapper = ({ children }: { children: ReactNode }) => (
  <AccountProvider>{children}</AccountProvider>
)

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  forgetPrefs()
  mocks.account = null
  mocks.answer = null
})

it('se connecter ou se déconnecter renoue le socket', async () => {
  const { result } = renderHook(() => ({ me: useAccount(), ...useAccountActions() }), { wrapper })
  await waitFor(() => expect(result.current).not.toBeNull())
  await act(async () => void (await result.current.login('Léa', 'motdepasse')))
  expect(mocks.reconnectSocket).toHaveBeenCalledTimes(1)
  await act(async () => void (await result.current.logout()))
  expect(mocks.reconnectSocket).toHaveBeenCalledTimes(2)
})

it('les pages gardées survivent au compte confirmé, pas à une déconnexion', async () => {
  mocks.account = LEA
  const page = () => renderHook(() => useKept('essai', 'vide'))
  const first = page()
  act(() => first.result.current[1]('lu'))
  const { result } = renderHook(() => ({ me: useAccount(), ...useAccountActions() }), { wrapper })
  await waitFor(() => expect(result.current?.me?.pseudo).toBe('Léa'))
  expect(page().result.current[0]).toBe('lu')
  await act(async () => void (await result.current.logout()))
  expect(page().result.current[0]).toBe('vide')
})

it('préférences pas lues : un clic n’enregistre rien, puis les relit', async () => {
  mocks.account = LEA
  mocks.prefs.mockRejectedValueOnce(new Error('panne')).mockResolvedValue(SAVED)
  const { result } = renderHook(() => usePrefs(), { wrapper })
  await waitFor(() => expect(mocks.prefs).toHaveBeenCalledTimes(1))
  await act(async () => result.current.toggleFavorite('jeux'))
  expect(mocks.savePrefs).not.toHaveBeenCalled()
  await waitFor(() => expect(result.current.prefs.favoriteThemes).toEqual(['films']))
})

it('deux clics rapides : la première réponse n’efface pas le second', async () => {
  mocks.account = LEA
  mocks.prefs.mockResolvedValue(SAVED)
  const answers: (() => void)[] = []
  mocks.savePrefs.mockImplementation((p) => new Promise((ok) => answers.push(() => ok(p))))
  const { result } = renderHook(() => usePrefs(), { wrapper })
  await waitFor(() => expect(result.current.prefs.favoriteThemes).toEqual(['films']))
  await act(async () => result.current.toggleFavorite('jeux'))
  await act(async () => result.current.toggleFavorite('disney'))
  await act(async () => answers[0]())
  expect(result.current.prefs.favoriteThemes).toEqual(['films', 'jeux', 'disney'])
  await act(async () => answers[1]())
  expect(mocks.savePrefs).toHaveBeenLastCalledWith({
    favoriteThemes: ['films', 'jeux', 'disney'],
    gameTypes: [],
  })
})

const LAST = 'iozytest-account'
/** Le serveur ne répond qu'à l'appel de la fonction rendue */
function holdServer() {
  let answer = () => {}
  mocks.answer = new Promise<void>((ok) => (answer = ok))
  return () => act(async () => answer())
}

it('serveur lent : le dernier compte se montre tout de suite, puis part s’il n’a plus cours', async () => {
  localStorage.setItem(LAST, JSON.stringify(LEA))
  const answer = holdServer()
  const { result } = renderHook(() => useAccount(), { wrapper })
  expect(result.current?.pseudo).toBe('Léa')
  await answer()
  expect(result.current).toBeNull()
  expect(localStorage.getItem(LAST)).toBeNull()
})

it('sans compte connu, l’app s’ouvre sans attendre ; une connexion entre-temps n’est pas défaite', async () => {
  const answer = holdServer()
  const { result } = renderHook(() => ({ me: useAccount(), ...useAccountActions() }), { wrapper })
  expect(result.current.me).toBeNull()
  await act(async () => void (await result.current.login('Léa', 'motdepasse')))
  await answer()
  expect(result.current.me?.pseudo).toBe('Léa')
})
