import { useEffect, useState } from 'react'
import { suggestionService } from '@/services/suggestionService'

/** Vrai quand le serveur annonce l'IA : ses boutons ne se montrent qu'alors. */
export function useHasAi(): boolean {
  const [hasAi, setHasAi] = useState(false)
  useEffect(() => {
    let cancelled = false
    void suggestionService.hasAi().then((ai) => !cancelled && setHasAi(ai))
    return () => {
      cancelled = true
    }
  }, [])
  return hasAi
}
