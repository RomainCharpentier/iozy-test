import { useCallback, useRef } from 'react'

/** La même fonction à chaque rendu, qui lit toujours le dernier état : une liste mémoïsée ne se
 *  redessine pas pour elle. À appeler depuis un événement, jamais pendant un rendu. */
export function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const latestRef = useRef(fn)
  latestRef.current = fn
  return useCallback((...args: A) => latestRef.current(...args), [])
}
