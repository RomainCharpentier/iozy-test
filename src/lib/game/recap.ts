/**
 * Ce qu'une partie laisse derrière elle (phase 3), côté client : le récapitulatif envoyé
 * par le serveur avec `game:end` (A-04), le classement de la soirée (N-07), les
 * contestations (A-02), et les calculs purs de l'écran de fin (moments, réécoute).
 * Même modèle que `server/domain/recap.js` et `server/domain/contest.js`.
 */
import type { Player } from '@/lib/game/types'
import { getQuestionPlayableEnd, getQuestionStartTime, pickPlayableStart } from '@/utils/timecode'
import { formatFoundAt } from '@/lib/game/rules'

export interface RecapRound {
  index: number
  questionId: string | null
  answer: string
  aliases?: string[]
  fields?: Record<string, string>
  category?: string | string[]
  mediaUrl: string
  type?: string
  startTime?: number
  endTime?: number
  duration?: number
  startFraction?: number
  timeLimit?: number
  /** Qui a trouvé le titre */
  found: string[]
  /** Instant de la bonne réponse (règle rapidité), en ms depuis le départ du chrono */
  foundAt: Record<string, number>
  roundPoints: Record<string, number>
  /** Ce que chacun a écrit en dernier */
  answers: Record<string, string>
  /** Scores après la manche */
  scores: Record<string, number>
}

export interface GameRecap {
  mode: 'speed' | 'classic'
  totalQuestions: number
  rounds: RecapRound[]
}

export interface EveningEntry {
  id: string
  name: string
  avatar?: string
  points: number
  wins: number
  games: number
  present: boolean
}

export interface Evening {
  /** Soirée enregistrée (N-02) : sa fiche est `/soirees/:id` */
  id?: string
  games: number
  players: EveningEntry[]
}

export type ContestStatus = 'pending' | 'accepted' | 'rejected'

export interface Contest {
  id: string
  questionIndex: number
  answer: string
  text: string
  playerId: string
  playerName: string
  status: ContestStatus
}

/** Le plus rapide d'un extrait (règle rapidité), ou null */
export function fastestOf(round: RecapRound): { playerId: string; atMs: number } | null {
  let best: { playerId: string; atMs: number } | null = null
  for (const [playerId, atMs] of Object.entries(round.foundAt ?? {})) {
    if (typeof atMs === 'number' && (!best || atMs < best.atMs)) best = { playerId, atMs }
  }
  return best
}

export type SelfResult =
  | { kind: 'found'; atMs?: number; points?: number }
  | { kind: 'missed'; text: string }
  | { kind: 'silent' }

/** Ce que le joueur local a fait sur un extrait */
export function selfResultOf(round: RecapRound, selfId: string): SelfResult {
  if (round.found.includes(selfId)) {
    return { kind: 'found', atMs: round.foundAt?.[selfId], points: round.roundPoints?.[selfId] }
  }
  const text = round.answers?.[selfId]?.trim()
  return text ? { kind: 'missed', text } : { kind: 'silent' }
}

/** « Opening 1 · Asian Kung-Fu Generation · 2003 » : les champs connus, dans un ordre lisible */
const FIELD_ORDER = ['type', 'number', 'title', 'artist', 'studio', 'year', 'season']
export function describeFields(fields: Record<string, string> | undefined): string {
  if (!fields) return ''
  const values: string[] = []
  const seen = new Set<string>()
  const typeAndNumber = [fields.type, fields.number].filter(Boolean).join(' ')
  if (typeAndNumber) {
    values.push(typeAndNumber)
    seen.add('type').add('number')
  }
  for (const key of [...FIELD_ORDER, ...Object.keys(fields)]) {
    if (seen.has(key) || !fields[key]) continue
    seen.add(key)
    values.push(fields[key])
  }
  return values.join(' · ')
}

/** Rang de compétition (1, 2, 2, 4) de chaque joueur pour des scores donnés */
function ranksOf(scores: Record<string, number>): Record<string, number> {
  const entries = Object.entries(scores)
  const ranks: Record<string, number> = {}
  for (const [id, score] of entries) {
    ranks[id] = 1 + entries.filter(([, other]) => other > score).length
  }
  return ranks
}

export type MomentKind = 'flash' | 'nobody' | 'comeback' | 'perfect'

export interface Moment {
  kind: MomentKind
  title: string
  detail: string
}

const ordinal = (rank: number) => (rank === 1 ? '1er' : `${rank}e`)

/**
 * Les moments de la partie (UX-04) : trois au plus, dans l'ordre : éclair (le plus
 * rapide), personne n'a trouvé, remontée ; un sans-faute à défaut.
 */
export function momentsOf(recap: GameRecap, players: Pick<Player, 'id' | 'name'>[]): Moment[] {
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? 'Un joueur'
  const moments: Moment[] = []
  const rounds = recap.rounds
  if (rounds.length === 0) return moments

  // Éclair : la bonne réponse la plus rapide de la partie
  let flash: { round: RecapRound; playerId: string; atMs: number } | null = null
  for (const round of rounds) {
    const best = fastestOf(round)
    if (best && (!flash || best.atMs < flash.atMs)) flash = { round, ...best }
  }
  if (flash) {
    moments.push({
      kind: 'flash',
      title: `Éclair : ${nameOf(flash.playerId)} en ${formatFoundAt(flash.atMs)}`,
      detail: `sur ${flash.round.answer}, l’extrait ${flash.round.index + 1}`,
    })
  }

  // Personne n'a trouvé
  const nobody = rounds.filter((r) => r.found.length === 0)
  if (nobody.length === 1) {
    moments.push({
      kind: 'nobody',
      title: 'Personne n’a trouvé',
      detail: `${nobody[0].answer}, l’extrait ${nobody[0].index + 1}`,
    })
  } else if (nobody.length > 1 && nobody.length < rounds.length) {
    moments.push({
      kind: 'nobody',
      title: `Personne n’a trouvé ${nobody.length} extraits`,
      detail: `dont ${nobody[0].answer}, l’extrait ${nobody[0].index + 1}`,
    })
  }

  // Remontée : le plus grand gain de places entre son pire rang (après une manche) et la fin
  const last = rounds[rounds.length - 1]
  if (rounds.length >= 3 && Object.keys(last.scores ?? {}).length >= 2) {
    const finalRanks = ranksOf(last.scores)
    let comeback: { id: string; from: number; to: number } | null = null
    for (const id of Object.keys(finalRanks)) {
      const worst = Math.max(...rounds.slice(0, -1).map((r) => ranksOf(r.scores ?? {})[id] ?? 1))
      const gain = worst - finalRanks[id]
      if (gain >= 1 && (!comeback || gain > comeback.from - comeback.to)) {
        comeback = { id, from: worst, to: finalRanks[id] }
      }
    }
    if (comeback) {
      let streak = 0
      let run = 0
      for (const round of rounds) {
        run = round.found.includes(comeback.id) ? run + 1 : 0
        streak = Math.max(streak, run)
      }
      moments.push({
        kind: 'comeback',
        title: `Remontée : ${nameOf(comeback.id)}, de ${ordinal(comeback.from)} à ${ordinal(comeback.to)}`,
        detail:
          streak >= 2 ? `${streak} extraits trouvés d’affilée` : `sur ${rounds.length} extraits`,
      })
    }
  }

  // Sans-faute, s'il reste de la place
  if (moments.length < 3) {
    const perfect = players.filter((p) => rounds.every((r) => r.found.includes(p.id)))
    if (perfect.length > 0 && rounds.length >= 2) {
      moments.push({
        kind: 'perfect',
        title: `Sans faute : ${perfect.map((p) => p.name).join(', ')}`,
        detail: `${rounds.length} extraits sur ${rounds.length}`,
      })
    }
  }

  return moments.slice(0, 3)
}

/**
 * Seconde de départ de l'extrait tel qu'il a été joué (même calcul que `QuestionCard`) :
 * « Réécouter » relit au même endroit. Sans durée connue, le début minimal de l'extrait.
 */
export function replayStartOf(round: RecapRound, defaultTimeLimit?: number): number {
  return pickPlayableStart(
    getQuestionStartTime(round),
    getQuestionPlayableEnd(round),
    round.timeLimit ?? defaultTimeLimit,
    round.startFraction
  )
}
