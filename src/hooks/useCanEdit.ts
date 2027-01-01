import { useEffect, useState } from 'react'
import { canEditBank } from '@/services/bankService'
import { useAccount } from '@/lib/account/GameAccount'

// Une seule question au serveur par compte : se connecter, se déconnecter ou changer de
// compte change le droit (un compte éditeur ou admin peut éditer), donc on redemande.
let pending: Promise<boolean> | null = null
let askedFor: string | null = null
let answer: boolean | undefined

/**
 * Cet appareil peut-il éditer la banque ? (A-12) `undefined` tant que le
 * serveur n'a pas répondu ; faux s'il ne répond pas.
 */
export function useCanEdit(): boolean | undefined {
  const who = useAccount()?.pseudo ?? null
  const [canEdit, setCanEdit] = useState(() => (askedFor === who ? answer : undefined))
  useEffect(() => {
    let cancelled = false
    if (!pending || askedFor !== who) {
      pending = canEditBank()
      askedFor = who
      answer = undefined
    }
    pending.then((value) => {
      if (cancelled) return
      answer = value
      setCanEdit(value)
    })
    return () => {
      cancelled = true
    }
  }, [who])
  return canEdit
}

/** Pour les tests : oublie la réponse gardée. */
export function resetCanEditCache(): void {
  pending = null
  askedFor = null
  answer = undefined
}
