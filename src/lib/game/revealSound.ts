import { isOnFire } from '@/lib/game/liveFeel'
import type { Player } from '@/lib/game/types'
import type { SoundName } from '@/utils/sounds'

/** Le son d'une révélation, d'après ce que l'extrait a donné au joueur de cet écran */
export function revealSound({
  verdict,
  me,
  round,
  judgedLive,
}: {
  /** Juste ou faux ; `undefined` : pas de réponse, ou il ne jouait pas (animateur) */
  verdict: boolean | undefined
  me: Pick<Player, 'lives' | 'lostAt' | 'outAt' | 'streak'> | undefined
  /** Numéro de l'extrait, à partir de 1 */
  round: number
  /** Règle « rapidité » : sa bonne réponse a déjà sonné pendant la manche */
  judgedLive: boolean
}): SoundName {
  if (me?.outAt === round) return 'out'
  if (me?.lostAt === round) return 'life'
  if (verdict === undefined || me?.lives === 0) return 'reveal'
  if (!verdict) return 'wrong'
  if (isOnFire(me?.streak)) return 'streak'
  return judgedLive ? 'reveal' : 'right'
}
