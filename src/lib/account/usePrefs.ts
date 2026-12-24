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
// Vrai une fois la lecture réussie : avant, enregistrer effacerait ce qu'on n'a pas lu
let ready = false
let lastWrite = 0
let writes: Promise<unknown> = Promise.resolve()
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
  ready = false
  set(EMPTY_PREFS)
}

function load(owner: string, signedIn: boolean) {
  loadedFor = owner
  ready = false
  set(EMPTY_PREFS)
  loadPrefs(signedIn)
    .then((prefs) => {
      if (loadedFor !== owner) return
      ready = true
      set(prefs)
    })
    .catch(() => {
      if (loadedFor === owner) loadedFor = null
    })
}

/** Thèmes préférés et types de partie enregistrés, du compte ou de l'appareil */
export function usePrefs() {
  const account = useAccount()
  const signedIn = !!account
  const owner = account ? `compte:${account.pseudo}` : 'appareil'

  useEffect(() => {
    if (loadedFor !== owner) load(owner, signedIn)
  }, [owner, signedIn])

  const prefs = useSyncExternalStore(subscribe, () => state)

  const change = useCallback(
    (update: (prefs: GamePrefs) => GamePrefs) => {
      if (!ready) {
        if (loadedFor !== owner) load(owner, signedIn)
        toast.error('Pas enregistré : tes préférences ne sont pas encore lues. Réessaie.')
        return
      }
      const before = state
      const next = update(state)
      set(next)
      const write = ++lastWrite
      // L'une après l'autre ; seule la réponse à la dernière compte
      const isLast = () => write === lastWrite && loadedFor === owner
      writes = writes
        .then(() => savePrefs(next, signedIn))
        .then((saved) => {
          if (isLast()) set(saved)
        })
        .catch(() => {
          if (isLast()) set(before)
          toast.error('Pas enregistré : le serveur ne répond pas.')
        })
    },
    [owner, signedIn]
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
