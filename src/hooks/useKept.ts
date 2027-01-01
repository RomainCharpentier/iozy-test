import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

const kept = new Map<string, unknown>()

/** Un autre compte : rien de l'ancien ne se réaffiche */
export function forgetKept(): void {
  kept.clear()
}

/**
 * Un `useState` qui survit à sa page : on y revient avec la dernière réponse du serveur, le temps
 * de la relire. Deux composants de même clé partagent la valeur de départ, pas les changements.
 */
export function useKept<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial))
  useEffect(() => {
    kept.set(key, value)
  }, [key, value])
  return [value, setValue]
}
