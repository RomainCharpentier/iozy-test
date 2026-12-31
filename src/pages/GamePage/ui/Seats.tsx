import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Flame,
  LayoutGrid,
  Rows2,
  SkipForward,
  X,
  type LucideIcon,
} from 'lucide-react'
import styles from '@/pages/GamePage/ui/Seats.module.scss'
import DancingChibi from '@/components/avatar/DancingChibi'
import Lives from '@/components/common/Lives'
import PlayerMiniCard from '@/components/common/PlayerMiniCard'
import type { Pose } from '@/lib/avatar/manifest'
import { chibiOf } from '@/lib/avatar/player'
import { isOnFire } from '@/lib/game/liveFeel'
import { formatFoundAt, formatScore } from '@/lib/game/rules'
import { isOut } from '@/lib/game/survival'
import { teamById } from '@/lib/game/teams'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import type { Player } from '@/lib/game/types'
import type { LiveBubble } from '@/pages/GamePage/useLiveFeel'

/** Au-delà, une rangée qui défile, avec son tri et « Voir tout » */
export const SEATS_ROW_MAX = 6

const SORTS = [
  { id: 'score', name: 'Score' },
  { id: 'answer', name: 'Réponse' },
  { id: 'name', name: 'Nom' },
] as const
type SeatSort = (typeof SORTS)[number]['id']

export type SeatTone = 'done' | 'ok' | 'ko' | 'none'

export interface SeatState {
  /** Le visage du chibi : content, neutre ou déçu */
  pose: Pose
  /** L'étiquette ; « Répondu » et « Raté » ne sont que lus, leur symbole suffit */
  label: string | null
  tone: SeatTone
  points: number | null
}

export interface SeatRound {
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
 * Ce que montre une place à un instant de la manche. Pendant la devinette, jamais la
 * réponse : seulement qu'il a trouvé ou répondu. À la révélation, ce qu'il a tapé (déjà
 * diffusé par `game:answers-validated`) et son visage.
 */
export function seatStateOf(playerId: string, round: SeatRound): SeatState {
  if (!round.isRevealPhase) {
    if (round.foundPlayerIds.includes(playerId)) {
      return { pose: 'happy', label: 'Trouvé', tone: 'ok', points: null }
    }
    const answered = round.answeredPlayers.has(playerId)
    return {
      pose: 'neutral',
      label: answered ? 'Répondu' : null,
      tone: answered ? 'done' : 'none',
      points: null,
    }
  }
  const verdict = round.validatedAnswers[playerId]
  const answer = round.playerAnswers[playerId]?.trim()
  // Champ vidé avant la fin : il n'a rien répondu
  const missed = verdict === false && answer !== ''
  const points = round.roundPoints?.[playerId] ?? null
  const at = round.foundAt?.[playerId]
  if (verdict === true) {
    // La bonne réponse est déjà écrite en grand : sa place dit ce qu'elle rapporte
    const found = typeof at === 'number' ? formatFoundAt(at) : 'Trouvé'
    return { pose: 'happy', label: points ? `+${formatScore(points)}` : found, tone: 'ok', points }
  }
  return {
    pose: 'sad',
    label: missed ? answer || 'Raté' : null,
    tone: missed ? 'ko' : 'none',
    points,
  }
}

/**
 * L'ordre des places, figé le temps d'un extrait : rien ne bouge à la révélation. Le tri
 * « Réponse » seul suit la devinette (les premiers à répondre devant), puis se fige aussi.
 */
function useSeatOrder(
  players: Player[],
  questionIndex: number,
  sort: SeatSort,
  answered: string[],
  guessing: boolean
): Player[] {
  const orderRef = useRef<{ index: number; sort: SeatSort; ids: string[] } | null>(null)
  const last = orderRef.current
  if (last?.index !== questionIndex || last.sort !== sort || (sort === 'answer' && guessing)) {
    const place = (id: string) => {
      const at = answered.indexOf(id)
      return at < 0 ? Infinity : at
    }
    const ranked = [...players].sort(
      (a, b) =>
        (sort === 'name' && a.name.localeCompare(b.name, 'fr')) ||
        (sort === 'answer' && place(a.id) !== place(b.id) && place(a.id) - place(b.id)) ||
        (b.lives ?? 0) - (a.lives ?? 0) ||
        b.score - a.score
    )
    orderRef.current = { index: questionIndex, sort, ids: ranked.map((p) => p.id) }
  }
  const { ids } = orderRef.current!
  // Un arrivant prend la dernière place
  for (const { id } of players) if (!ids.includes(id)) ids.push(id)
  return [...players].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
}

interface SeatsProps extends SeatRound {
  players: Player[]
  selfId?: string
  questionIndex: number
  /** L'extrait est parti : ceux qui n'ont rien envoyé cherchent */
  searching?: boolean
  /** La télé du salon : lue de loin, rien à toucher */
  tv?: boolean
  /** Derniers messages du chat, par joueur */
  bubbles?: Record<string, LiveBubble>
  /** Change à chaque essai raté du joueur local : déçu une seconde (UX-6) */
  selfMissKey?: number
  skipVotes?: Set<string>
  /** La télé : les danses lancées depuis les téléphones */
  dances?: Record<string, number>
  /** « Le dernier choisit » : qui choisit le thème en ce moment */
  choosingId?: string | null
  /** Le salon : la carte d'un joueur se lit avec */
  roomCode?: string | null
}

/**
 * Les places des joueurs, sous la réponse : une carte chacun, le personnage et ce qu'il a
 * répondu. Jusqu'à six sur une rangée ; au-delà, la rangée défile sous une barre (tri, flèches),
 * et « Voir tout » les montre tous en petites cases. Toucher une place ouvre la carte du joueur.
 */
export default function Seats({
  players,
  selfId,
  questionIndex,
  searching = false,
  tv = false,
  bubbles = {},
  selfMissKey = 0,
  skipVotes = new Set(),
  choosingId = null,
  roomCode = null,
  dances = {},
  ...round
}: SeatsProps) {
  const [selfSad, setSelfSad] = useState(false)
  useEffect(() => {
    if (!selfMissKey) return
    setSelfSad(true)
    const timeoutId = window.setTimeout(() => setSelfSad(false), 1000)
    return () => window.clearTimeout(timeoutId)
  }, [selfMissKey])
  const [sort, setSort] = useState<SeatSort>('score')
  const [showAll, setShowAll] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  // L'animateur ne joue pas : il n'est pas classé
  const seated = useSeatOrder(
    players.filter((p) => !p.isAnimator),
    questionIndex,
    sort,
    [...round.foundPlayerIds, ...round.answeredPlayers],
    !round.isRevealPhase
  )
  const count = seated.length
  if (count === 0) return null

  const crowd = count > SEATS_ROW_MAX
  // La télé ne se touche pas : tout le monde y est toujours visible, dans la hauteur de l'extrait
  const compact = tv ? count > 3 : crowd && showAll
  const slide = (way: number) =>
    rowRef.current?.scrollBy({ left: way * rowRef.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section
      className={styles.seats}
      aria-label="Classement"
      data-testid="game-players-panel"
      data-view={compact ? 'all' : crowd ? 'row' : 'cards'}
      data-count={count}
      data-tv={tv || undefined}
    >
      {crowd && !tv && (
        <div className={styles.bar}>
          <b className={styles.count}>{count} joueurs</b>
          <div className={styles.sorts} role="radiogroup" aria-label="Trier les joueurs">
            {SORTS.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={sort === id}
                tabIndex={sort === id ? 0 : -1}
                onKeyDown={radioGroupKeys}
                onClick={() => setSort(id)}
              >
                {name}
              </button>
            ))}
          </div>
          {!showAll && (
            <span className={styles.arrows}>
              <button type="button" aria-label="Joueurs précédents" onClick={() => slide(-1)}>
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Joueurs suivants" onClick={() => slide(1)}>
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </span>
          )}
          <button
            type="button"
            className={styles.all}
            aria-expanded={showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? (
              <Rows2 size={18} aria-hidden="true" />
            ) : (
              <LayoutGrid size={18} aria-hidden="true" />
            )}
            {showAll ? 'Réduire' : 'Voir tout'}
          </button>
        </div>
      )}
      <div ref={rowRef} className={styles.list}>
        {seated.map((player) => {
          const isSelf = player.id === selfId
          const base = seatStateOf(player.id, round)
          // Essai raté pendant l'écoute : son propre chibi fait la moue, puis revient
          const missed = isSelf && selfSad && !round.isRevealPhase && base.pose === 'neutral'
          const pose = missed ? 'sad' : base.pose
          const out = isOut(player)
          const choosing = player.id === choosingId
          // « Survie » : la chute se dit à la révélation de son dernier extrait
          const fell = out && round.isRevealPhase && player.outAt === questionIndex + 1
          const skipping =
            !round.isRevealPhase && base.tone !== 'ok' && !out && skipVotes.has(player.id)
          const tag: { tone: string; Icon?: LucideIcon; text: string; quiet?: boolean } | null =
            fell
              ? { tone: 'ko', Icon: X, text: 'éliminé' }
              : out
                ? { tone: 'out', text: `extrait ${player.outAt}` }
                : choosing
                  ? { tone: 'done', Icon: Ellipsis, text: 'choisit' }
                  : skipping
                    ? { tone: 'skip', Icon: SkipForward, text: 'Veut passer', quiet: true }
                    : base.label
                      ? {
                          tone: base.tone,
                          Icon: base.tone === 'ko' ? X : Check,
                          text: base.label,
                          quiet: base.tone === 'done' || base.label === 'Raté',
                        }
                      : !compact && searching && !round.isRevealPhase
                        ? { tone: 'wait', Icon: Ellipsis, text: 'Cherche', quiet: true }
                        : null
          // Rang de compétition : égalités au même rang, aucun tant que personne n'a marqué
          const rank = 1 + seated.filter((p) => p.score > player.score).length
          const onFire = isOnFire(player.streak)
          const gained = typeof base.points === 'number' && base.points > 0
          const team = teamById(player.team)
          const bubble = bubbles[player.id]
          const won = base.tone === 'ok'
          const seat = {
            className: styles.seat,
            'data-testid': 'seat',
            'data-tone': out && !fell ? 'out' : tag?.tone,
            'data-pose': pose,
            'data-self': isSelf || undefined,
            'data-out': out || undefined,
            'data-away': player.connected === false || undefined,
          }
          const content = (
            <>
              <DancingChibi
                dances={dances[player.id] ?? 0}
                look={chibiOf(player.look)}
                pose={pose}
                crop={compact ? 'head' : 'full'}
                // Victoire (trouvé) ou échec (raté, essai faux), rien d'autre
                motion={won ? 'hop' : base.tone === 'ko' || missed ? 'shake' : null}
                motionKey={`${questionIndex}-${base.tone}-${round.isRevealPhase}-${missed ? selfMissKey : 0}`}
                className={compact ? styles.head : styles.body}
              />
              <span className={styles.text}>
                <span className={styles.name}>
                  {team && (
                    <span
                      className={styles.team}
                      style={{ background: team.tone }}
                      title={team.name}
                    >
                      <span className="iozy-sr-only">Équipe {team.name} : </span>
                    </span>
                  )}
                  <span className={styles.nameText}>{player.name}</span>
                  {isSelf && <span className="iozy-sr-only"> (toi)</span>}
                  {player.connected === false && <span className="iozy-sr-only"> (absent)</span>}
                  {out && !fell && <span className="iozy-sr-only"> (éliminé)</span>}
                </span>
                <span className={styles.score}>
                  {typeof player.lives === 'number' ? (
                    <Lives lives={player.lives} size="1em" short={compact} />
                  ) : (
                    <>
                      <span>{formatScore(player.score)}</span>
                      <span className={styles.unit}>{player.score >= 2 ? 'pts' : 'pt'}</span>
                    </>
                  )}
                  {gained && (
                    <span className={styles.points} aria-hidden={won || undefined}>
                      +{formatScore(base.points ?? 0)}
                    </span>
                  )}
                  {onFire && (
                    <span className={styles.fire} data-testid="seat-fire">
                      <Flame size="0.95em" strokeWidth={2.5} aria-hidden="true" />
                      {player.streak}
                      <span className="iozy-sr-only"> d’affilée</span>
                    </span>
                  )}
                </span>
              </span>
              {bubble?.text && (
                <span key={bubble.seq} className={styles.say}>
                  {bubble.text}
                </span>
              )}
              {tag && (
                <span
                  className={styles.tag}
                  data-tone={tag.tone}
                  data-quiet={tag.quiet || undefined}
                  data-points={(tag.tone === 'ok' && gained) || undefined}
                >
                  {tag.Icon && <tag.Icon size="1em" strokeWidth={3.5} aria-hidden="true" />}
                  <span className={styles.tagText}>{tag.text}</span>
                </span>
              )}
            </>
          )
          return tv ? (
            <div key={player.id} {...seat}>
              {content}
            </div>
          ) : (
            <PlayerMiniCard
              key={player.id}
              player={player}
              rank={rank}
              isSelf={isSelf}
              roomCode={roomCode}
              side="top"
            >
              <button type="button" {...seat}>
                {content}
              </button>
            </PlayerMiniCard>
          )
        })}
      </div>
    </section>
  )
}
