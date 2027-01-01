/**
 * Les formats de partie (DR-14) : choisis sur l'accueil, en un geste, au lieu de deux
 * curseurs dans le salon. Le salon reste réglable (« Modifier ») ; le format n'en est
 * que le point de départ. Le choix est retenu sur l'appareil (`settingsService`).
 */

export type GameFormatId = 'express' | 'soiree' | 'marathon'

export interface GameFormat {
  id: GameFormatId
  label: string
  questionCount: number
  /** Chrono de chaque extrait, en secondes */
  timeLimit: number
  /** Une phrase : à quoi s'attendre */
  pitch: string
}

export const GAME_FORMATS: GameFormat[] = [
  { id: 'express', label: 'Express', questionCount: 5, timeLimit: 15, pitch: 'Pour se chauffer' },
  { id: 'soiree', label: 'Soirée', questionCount: 10, timeLimit: 20, pitch: 'La partie type' },
  { id: 'marathon', label: 'Marathon', questionCount: 20, timeLimit: 20, pitch: 'Pour les mordus' },
]

export const DEFAULT_FORMAT_ID: GameFormatId = 'soiree'

export function getFormat(id: string | undefined | null): GameFormat {
  return (
    GAME_FORMATS.find((f) => f.id === id) ?? GAME_FORMATS.find((f) => f.id === DEFAULT_FORMAT_ID)!
  )
}
