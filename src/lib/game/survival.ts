/** « Survie » : trois vies, même règle que `server/domain/survival.js` */
import type { Player } from '@/lib/game/types'

export const LIVES = 3

/** Le serveur ne donne des vies qu'en « Survie » */
export const isSurvival = (players: Player[]) => players.some((p) => typeof p.lives === 'number')

export const isOut = (player: Player) => player.lives === 0

/** Segments de la barre : la longueur de la partie n'est pas connue d'avance */
export const survivalSegments = (questionIndex: number) => Math.max(10, questionIndex + 1)
