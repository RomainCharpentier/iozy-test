import { Flame } from 'lucide-react'
import styles from '@/pages/GamePage/ui/Troupe.module.scss'
import Character from '@/components/character/Character'
import ChibiView from '@/components/avatar/ChibiView'
import { chibiPoseOf } from '@/lib/avatar/fromCharacter'
import {
  catchphraseOf,
  characterOrGuest,
  type CharacterSpec,
  type Expression,
  type Pose,
} from '@/components/character/parts'
import { formatFoundAt } from '@/lib/game/rules'
import { isOnFire, reactionLabel } from '@/lib/game/liveFeel'
import type { LiveReaction } from '@/pages/GamePage/useLiveFeel'
import type { Player } from '@/lib/game/types'

/** Au-delà, la scène ne montre que les têtes (et passe sur deux rangées) */
export const TROUPE_FULL_BODY_MAX = 8

export type BubbleTone = 'found' | 'wait' | 'ok' | 'ko' | 'react' | 'none'

export interface ActorState {
  expression: Expression
  pose: Pose
  bubble: string | null
  tone: BubbleTone
  points: number | null
}

export interface TroupeRound {
  isRevealPhase: boolean
  /** Rapidité : qui a trouvé pendant la devinette */
  foundPlayerIds: string[]
  /** Classique : qui a envoyé une réponse */
  answeredPlayers: Set<string>
  /** Après validation : réponse tapée, juste ou fausse, points et instant (rapidité) */
  playerAnswers: Record<string, string>
  validatedAnswers: Record<string, boolean>
  roundPoints?: Record<string, number>
  foundAt?: Record<string, number>
}

/**
 * Ce que fait un personnage à un instant de la manche. Pendant la devinette, jamais la
 * réponse : seulement « Trouvé » ou « Réponse envoyée » (même règle que le classement).
 * Au reveal, ce qu'il a tapé (déjà diffusé par `game:answers-validated`) et son visage.
 * Le « Trouvé ! » est le cri choisi pour son personnage (« Yatta ! », « Trop facile ! »…).
 */
export function actorStateOf(
  playerId: string,
  round: TroupeRound,
  /** Ce que crie son personnage quand il trouve */
  cry = 'Trouvé !'
): ActorState {
  if (!round.isRevealPhase) {
    if (round.foundPlayerIds.includes(playerId)) {
      return { expression: 'joie', pose: 'salut', bubble: cry, tone: 'found', points: null }
    }
    if (round.answeredPlayers.has(playerId)) {
      return {
        expression: 'malice',
        pose: 'repos',
        bubble: 'Réponse envoyée',
        tone: 'wait',
        points: null,
      }
    }
    return { expression: 'neutre', pose: 'repos', bubble: null, tone: 'none', points: null }
  }
  const verdict = round.validatedAnswers[playerId]
  const answer = round.playerAnswers[playerId]?.trim()
  const points = round.roundPoints?.[playerId] ?? null
  const at = round.foundAt?.[playerId]
  if (verdict === true) {
    return {
      expression: 'joie',
      pose: 'victoire',
      bubble: answer || (typeof at === 'number' ? `Trouvé · ${formatFoundAt(at)}` : 'Trouvé'),
      tone: 'ok',
      points,
    }
  }
  if (answer) return { expression: 'triste', pose: 'repos', bubble: answer, tone: 'ko', points }
  return { expression: 'surpris', pose: 'repos', bubble: null, tone: 'none', points }
}

/** Le personnage d'un joueur : celui de son compte, sinon l'avatar « Invité » */
export function characterOf(player: Pick<Player, 'id' | 'look'>): CharacterSpec {
  return characterOrGuest(player.look)
}

/** En feu (3 d'affilée et plus) : des flammes autour de lui, quelle que soit son aura */
export function stageCharacterOf(player: Pick<Player, 'id' | 'look' | 'streak'>): CharacterSpec {
  const spec = characterOf(player)
  return isOnFire(player.streak) ? { ...spec, aura: 'flammes' } : spec
}

/** Une réaction en cours prend la bulle et fait sauter le personnage */
export function withReaction(state: ActorState, live: LiveReaction | undefined): ActorState {
  const label = live ? reactionLabel(live.reaction) : null
  return label ? { ...state, bubble: label, tone: 'react' } : state
}

interface TroupeProps extends TroupeRound {
  players: Player[]
  selfId?: string
  questionIndex: number
  /** large : l'écran du salon, vu de loin */
  size?: 'normal' | 'large'
  /** Réactions en direct, par joueur */
  reactions?: Record<string, LiveReaction>
}

/**
 * La scène sous l'extrait : chaque joueur est un personnage debout, qui saute quand il
 * trouve et réagit au reveal. Décorative pour les lecteurs d'écran : le classement à
 * côté dit la même chose en texte.
 */
export default function Troupe({
  players,
  selfId,
  questionIndex,
  size = 'normal',
  reactions = {},
  ...round
}: TroupeProps) {
  const actors = players.filter((p) => !p.isAnimator)
  if (actors.length === 0) return null
  const headsOnly = actors.length > TROUPE_FULL_BODY_MAX
  return (
    <div
      className={styles.troupe}
      data-heads={headsOnly ? 'true' : undefined}
      data-size={size}
      data-testid="troupe"
      aria-hidden="true"
    >
      {actors.map((player) => {
        const spec = stageCharacterOf(player)
        const live = reactions[player.id]
        const state = withReaction(actorStateOf(player.id, round, catchphraseOf(spec)), live)
        const found = state.tone === 'found' || state.tone === 'ok'
        const onFire = isOnFire(player.streak)
        return (
          <div
            key={player.id}
            className={styles.actor}
            data-tone={state.tone}
            data-self={player.id === selfId ? 'true' : undefined}
            data-fire={onFire ? 'true' : undefined}
            data-testid="troupe-actor"
            data-expression={state.expression}
          >
            {state.bubble && (
              <span className={styles.bubble} data-tone={state.tone}>
                {state.bubble}
              </span>
            )}
            {player.look?.chibi ? (
              <ChibiView
                look={player.look.chibi}
                pose={chibiPoseOf(state.expression)}
                crop={headsOnly ? 'head' : 'full'}
                motion={found || live ? 'hop' : state.tone === 'ko' ? 'shake' : 'breath'}
                // même règle que la clé du personnage 2D : rejoue le mouvement à chaque trouvaille
                motionKey={`${questionIndex}-${found ? 'found' : 'idle'}-${round.isRevealPhase}-${live?.seq ?? 0}`}
                label=""
                className={styles.body}
              />
            ) : (
              <Character
                // La clé rejoue le saut à chaque trouvaille
                key={`${questionIndex}-${found ? 'found' : 'idle'}-${round.isRevealPhase}-${live?.seq ?? 0}`}
                spec={spec}
                expression={state.expression}
                pose={headsOnly ? 'repos' : state.pose}
                crop={headsOnly ? 'tete' : 'corps'}
                hop={found || Boolean(live)}
                className={styles.body}
              />
            )}
            <span className={styles.name}>
              {onFire && (
                <span className={styles.fire} data-testid="troupe-fire">
                  <Flame size={11} strokeWidth={2.5} />
                  {player.streak}
                </span>
              )}
              {player.id === selfId ? 'Toi' : player.name}
            </span>
            {typeof state.points === 'number' && state.points > 0 && (
              <span className={styles.points}>+{state.points}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
