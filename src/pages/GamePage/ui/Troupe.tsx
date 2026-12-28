import { useEffect, useState } from 'react'
import { Flame, Heart } from 'lucide-react'
import styles from '@/pages/GamePage/ui/Troupe.module.scss'
import ChibiView from '@/components/avatar/ChibiView'
import type { Pose } from '@/lib/avatar/manifest'
import { chibiOf } from '@/lib/avatar/player'
import { formatFoundAt } from '@/lib/game/rules'
import { isOut } from '@/lib/game/survival'
import { isOnFire } from '@/lib/game/liveFeel'
import type { LiveBubble } from '@/pages/GamePage/useLiveFeel'
import type { Player } from '@/lib/game/types'

/** Au-delà, la scène ne montre que les têtes (et passe sur deux rangées) */
export const TROUPE_FULL_BODY_MAX = 8

export type BubbleTone = 'found' | 'wait' | 'ok' | 'ko' | 'react' | 'none'

export interface ActorState {
  /** Le visage du chibi : content, neutre ou déçu */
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
 * Ce que fait un chibi à un instant de la manche. Pendant la devinette, jamais la
 * réponse : seulement « Trouvé ! » ou « Répondu » (même règle que le classement).
 * Au reveal, ce qu'il a tapé (déjà diffusé par `game:answers-validated`) et son visage.
 */
export function actorStateOf(playerId: string, round: TroupeRound): ActorState {
  if (!round.isRevealPhase) {
    if (round.foundPlayerIds.includes(playerId)) {
      return { pose: 'happy', bubble: 'Trouvé !', tone: 'found', points: null }
    }
    if (round.answeredPlayers.has(playerId)) {
      return { pose: 'neutral', bubble: 'Répondu', tone: 'wait', points: null }
    }
    return { pose: 'neutral', bubble: null, tone: 'none', points: null }
  }
  const verdict = round.validatedAnswers[playerId]
  const answer = round.playerAnswers[playerId]?.trim()
  const points = round.roundPoints?.[playerId] ?? null
  const at = round.foundAt?.[playerId]
  if (verdict === true) {
    return {
      pose: 'happy',
      bubble: answer || (typeof at === 'number' ? `Trouvé · ${formatFoundAt(at)}` : 'Trouvé'),
      tone: 'ok',
      points,
    }
  }
  // Rien tapé au reveal : déçu aussi
  return { pose: 'sad', bubble: answer || null, tone: answer ? 'ko' : 'none', points }
}

/** Un message du chat prend la bulle et fait sauter le personnage */
export function withBubble(state: ActorState, live: LiveBubble | undefined): ActorState {
  return live?.text ? { ...state, bubble: live.text, tone: 'react' } : state
}

interface TroupeProps extends TroupeRound {
  players: Player[]
  selfId?: string
  questionIndex: number
  /** large : l'écran du salon, vu de loin */
  size?: 'normal' | 'large'
  /** Derniers messages du chat, par joueur */
  bubbles?: Record<string, LiveBubble>
  /** Change à chaque essai raté du joueur local : déçu une seconde (UX-6) */
  selfMissKey?: number
}

/**
 * La scène sous l'extrait : chaque joueur est un chibi debout, qui saute quand il
 * trouve et réagit au reveal. Décorative pour les lecteurs d'écran : le classement à
 * côté dit la même chose en texte.
 */
export default function Troupe({
  players,
  selfId,
  questionIndex,
  size = 'normal',
  bubbles = {},
  selfMissKey = 0,
  ...round
}: TroupeProps) {
  const [selfSad, setSelfSad] = useState(false)
  useEffect(() => {
    if (!selfMissKey) return
    setSelfSad(true)
    const timeoutId = window.setTimeout(() => setSelfSad(false), 1000)
    return () => window.clearTimeout(timeoutId)
  }, [selfMissKey])
  const actors = players.filter((p) => !p.isAnimator)
  if (actors.length === 0) return null
  const headsOnly = actors.length > TROUPE_FULL_BODY_MAX
  return (
    <div
      className={styles.troupe}
      data-heads={headsOnly ? 'true' : undefined}
      data-size={size}
      data-reveal={round.isRevealPhase ? 'true' : undefined}
      data-testid="troupe"
      aria-hidden="true"
    >
      {actors.map((player) => {
        const live = bubbles[player.id]
        const base = actorStateOf(player.id, round)
        // Essai raté pendant l'écoute : son propre chibi fait la moue, puis revient
        const missed =
          player.id === selfId && selfSad && !round.isRevealPhase && base.pose === 'neutral'
        const out = isOut(player)
        // « Survie » : la bulle dit la chute, à la révélation de son dernier extrait
        const fell = out && round.isRevealPhase && player.outAt === questionIndex + 1
        const state = withBubble(
          fell ? { ...base, bubble: 'éliminé' } : missed ? { ...base, pose: 'sad' } : base,
          live
        )
        const found = state.tone === 'found' || state.tone === 'ok'
        const onFire = isOnFire(player.streak)
        return (
          <div
            key={player.id}
            className={styles.actor}
            data-tone={state.tone}
            data-self={player.id === selfId ? 'true' : undefined}
            data-away={player.connected === false ? 'true' : undefined}
            data-out={out ? 'true' : undefined}
            data-fire={onFire ? 'true' : undefined}
            data-testid="troupe-actor"
            data-pose={state.pose}
          >
            {state.bubble && (
              <span className={styles.bubble} data-tone={fell && !live?.text ? 'out' : state.tone}>
                {state.bubble}
              </span>
            )}
            <ChibiView
              look={chibiOf(player.look)}
              pose={state.pose}
              crop={headsOnly ? 'head' : 'full'}
              // Victoire (trouvé) ou échec (raté, essai faux), rien d'autre : ni respiration ni saut au message
              motion={found ? 'hop' : state.tone === 'ko' || missed ? 'shake' : null}
              motionKey={`${questionIndex}-${found ? 'found' : 'idle'}-${round.isRevealPhase}-${missed ? selfMissKey : 0}`}
              label=""
              className={styles.body}
            />
            <span className={styles.name}>
              {/* Devant le nom : une ligne de plus faisait rétrécir la vidéo à la révélation */}
              {typeof state.points === 'number' && state.points > 0 && (
                <span className={styles.points}>+{state.points}</span>
              )}
              {/* La télé n'a pas de classement : les vies se lisent ici */}
              {size === 'large' && typeof player.lives === 'number' && player.lives > 0 && (
                <span className={styles.lives}>
                  <Heart size="0.8em" fill="currentColor" />
                  {player.lives}
                </span>
              )}
              {onFire && (
                <span className={styles.fire} data-testid="troupe-fire">
                  <Flame size={11} strokeWidth={2.5} />
                  {player.streak}
                </span>
              )}
              {player.id === selfId ? 'Toi' : player.name}
            </span>
          </div>
        )
      })}
    </div>
  )
}
