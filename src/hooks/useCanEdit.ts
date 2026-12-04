import { useEffect, useState } from 'react'
import { canEditBank } from '@/services/bankService'

// Une seule question au serveur par chargement de l'app : la connexion à un
// compte Iozy se fait sur IozyCore, qui recharge la page en revenant.
let pending: Promise<boolean> | null = null

/**
 * Cet appareil peut-il éditer la banque ? (A-12) `undefined` tant que le
 * serveur n'a pas répondu ; faux s'il ne répond pas.
 */
export function useCanEdit(): boolean | undefined {
  const [canEdit, setCanEdit] = useState<boolean | undefined>(undefined)
  useEffect(() => {
    let cancelled = false
    pending ??= canEditBank()
    pending.then((value) => {
      if (!cancelled) setCanEdit(value)
    })
    return () => {
      cancelled = true
    }
  }, [])
  return canEdit
}

/** Pour les tests : oublie la réponse gardée. */
export function resetCanEditCache(): void {
  pending = null
}
