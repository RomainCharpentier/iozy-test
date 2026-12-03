import { createContext, useContext } from 'react'

/** Le chrono de la manche en cours, pour le cadran d'écoute (`Soundwave`).
 *  Fourni par QuestionCard autour du lecteur ; absent ailleurs (éditeur,
 *  aperçus), le cadran montre alors seulement l'égaliseur. */
export interface RoundClock {
  secondsRemaining: number
  totalSeconds: number
}

export const RoundClockContext = createContext<RoundClock | null>(null)

export function useRoundClock(): RoundClock | null {
  return useContext(RoundClockContext)
}
