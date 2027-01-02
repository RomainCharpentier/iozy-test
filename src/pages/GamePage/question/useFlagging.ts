import { useEffect, useState } from 'react'
import { useStable } from '@/hooks/useStable'

/** Le son lui-même est faux, pas un texte : rien à corriger par écrit */
export const SOUND_FAULT = 'sound'

/** `fault` : `answer`, `sound` ou la clé d'un champ ; `value` : la correction */
export type OnFlag = (fault: string, value?: string) => void

/**
 * Signaler à la révélation : le drapeau rend la réponse touchable, toucher ce qui est faux le
 * signale aussitôt, et la correction, facultative, part à Entrée ou avec l'extrait.
 */
export function useFlagging(onFlag?: OnFlag) {
  const [pointing, setPointing] = useState(false)
  const [faults, setFaults] = useState<string[]>([])
  const [fix, setFix] = useState<{ fault: string; was: string; text: string } | null>(null)

  const sendFix = useStable(() => {
    const text = fix?.text.trim()
    if (fix && text && text !== fix.was) onFlag?.(fix.fault, text)
    setFix(null)
  })
  // La carte est recréée à chaque extrait : ce qui est écrit part avec elle
  useEffect(() => sendFix, [sendFix])

  return {
    pointing,
    faults,
    fix,
    toggle: () => {
      sendFix()
      setPointing(!pointing)
    },
    cancel: () => setPointing(false),
    /** `was` : le texte faux ; absent, rien à corriger */
    pick: (fault: string, was?: string) => {
      setPointing(false)
      setFaults([...faults.filter((one) => one !== fault), fault])
      setFix(was === undefined ? null : { fault, was, text: '' })
      onFlag?.(fault)
    },
    write: (text: string) => setFix(fix && { ...fix, text }),
    sendFix,
    dropFix: () => setFix(null),
  }
}

export type Flagging = ReturnType<typeof useFlagging>
