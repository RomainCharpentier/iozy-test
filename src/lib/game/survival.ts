/** « Survie » : trois vies, même règle que `server/domain/survival.js` */
import type { Player } from '@/lib/game/types'

export const LIVES = 3

/** Le serveur ne donne des vies qu'en « Survie » */
export const isSurvival = (players: Player[]) => players.some((p) => typeof p.lives === 'number')

export const isOut = (player: Player) => player.lives === 0
