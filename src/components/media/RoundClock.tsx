import { createContext, useContext } from 'react'

/** Le chrono de la manche en cours, pour le cadran d'écoute (`Soundwave`).
 *  Fourni par QuestionCard autour du lecteur ; absent ailleurs (éditeur,
 *  aperçus), le cadran montre alors seulement l'égaliseur. */
export interface RoundClock {
  secondsRemaining: number
  totalSeconds: number
  /** Manche par paliers : le palier en cours (0, 1, 2) */
  step?: number
  /** « Vitesse folle » : l'anneau en ambre */
  tempo?: boolean
}

export const RoundClockContext = createContext<RoundClock | null>(null)

export function useRoundClock(): RoundClock | null {
  return useContext(RoundClockContext)
}
