import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/lib/account/GameAccount'
import {
  EMPTY_PREFS,
  loadPrefs,
  newGameTypeId,
  savePrefs,
  type GamePrefs,
  type GameType,
} from '@/services/prefsService'

// Un seul état pour toute l'app : l'accueil et le salon voient les mêmes préférences
let state: GamePrefs = EMPTY_PREFS
let loadedFor: string | null = null
const listeners = new Set<() => void>()
const set = (next: GamePrefs) => {
  state = next
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Oublie les préférences chargées : la prochaine lecture repart du stockage (tests) */
export function forgetPrefs() {
  loadedFor = null
  set(EMPTY_PREFS)
}

/** Thèmes préférés et types de partie enregistrés, du compte ou de l'appareil */
export function usePrefs() {
  const account = useAccount()
  const signedIn = !!account
  const owner = account ? `compte:${account.pseudo}` : 'appareil'

  useEffect(() => {
    if (loadedFor === owner) return
    loadedFor = owner
    set(EMPTY_PREFS)
    loadPrefs(signedIn)
      .then((prefs) => loadedFor === owner && set(prefs))
      .catch(() => {
        loadedFor = null
      })
  }, [owner, signedIn])

  const prefs = useSyncExternalStore(subscribe, () => state)

  const change = useCallback(
    (update: (prefs: GamePrefs) => GamePrefs) => {
      const before = state
      set(update(state))
      savePrefs(state, signedIn)
        .then(set)
        .catch(() => {
          set(before)
          toast.error('Pas enregistré : le serveur ne répond pas.')
        })
    },
    [signedIn]
  )

  const toggleFavorite = useCallback(
    (theme: string) =>
      change((p) => ({
        ...p,
        favoriteThemes: p.favoriteThemes.includes(theme)
          ? p.favoriteThemes.filter((t) => t !== theme)
          : [...p.favoriteThemes, theme],
      })),
    [change]
  )

  /** Le plus récent d'abord ; un type du même nom est remplacé */
  const saveGameType = useCallback(
    (type: Omit<GameType, 'id'>) =>
      change((p) => {
        const same = p.gameTypes.find((t) => t.name.toLowerCase() === type.name.toLowerCase())
        const others = p.gameTypes.filter((t) => t !== same)
        return { ...p, gameTypes: [{ ...type, id: same?.id ?? newGameTypeId() }, ...others] }
      }),
    [change]
  )

  const removeGameType = useCallback(
    (id: string) => change((p) => ({ ...p, gameTypes: p.gameTypes.filter((t) => t.id !== id) })),
    [change]
  )

  return { prefs, toggleFavorite, saveGameType, removeGameType }
}
