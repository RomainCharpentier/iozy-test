/**
 * Les équipes (N-04) : 2 à 4 équipes aux tons de la charte. Le score d'une
 * équipe sur un extrait est la MEILLEURE réponse de ses membres, pas la somme :
 * une équipe de 4 n'a pas plus de chances qu'une équipe de 2 (calculé par le
 * serveur, `teamScores`). Ici, seulement ce qui s'affiche.
 */
import type { Player } from '@/lib/game/types'

export type TeamId = 'rose' | 'violet' | 'cyan' | 'ambre'

export interface TeamDef {
  id: TeamId
  name: string
  /** Variable CSS du ton (`--tone-*`, charte) */
  tone: string
}

export const TEAMS: TeamDef[] = [
  { id: 'rose', name: 'Rose', tone: 'var(--tone-pink)' },
  { id: 'violet', name: 'Violet', tone: 'var(--tone-violet)' },
  { id: 'cyan', name: 'Cyan', tone: 'var(--tone-cyan)' },
  { id: 'ambre', name: 'Ambre', tone: 'var(--tone-amber)' },
]

export const TEAM_COUNTS = [0, 2, 3, 4] as const
export type TeamCount = (typeof TEAM_COUNTS)[number]

/** Les équipes en jeu pour un nombre réglé (0 = pas d'équipes) */
export function activeTeams(count: number | null | undefined): TeamDef[] {
  return count && count >= 2 ? TEAMS.slice(0, Math.min(4, count)) : []
}

export function teamById(id: string | null | undefined): TeamDef | null {
  return TEAMS.find((t) => t.id === id) ?? null
}

/** « Équipe Rose » */
export function teamLabel(id: string | null | undefined): string {
  const team = teamById(id)
  return team ? `Équipe ${team.name}` : 'Sans équipe'
}

/** Les joueurs (hors animateur) rangés par équipe, dans l'ordre des équipes */
export function membersByTeam(players: Player[], count: number) {
  return activeTeams(count).map((team) => ({
    team,
    members: players.filter((p) => p.team === team.id && !p.isAnimator),
  }))
}

export interface TeamStanding {
  team: TeamDef
  score: number
  rank: number
  members: Player[]
}

/** Le classement des équipes (rang de compétition : égalité = même rang) */
export function teamStandings(
  players: Player[],
  count: number,
  scores: Record<string, number> | null | undefined
): TeamStanding[] {
  const rows = membersByTeam(players, count)
    .filter((row) => row.members.length > 0)
    .map((row) => ({ ...row, score: scores?.[row.team.id] ?? 0 }))
    .sort((a, b) => b.score - a.score)
  return rows.map((row) => ({
    ...row,
    rank: rows.findIndex((r) => r.score === row.score) + 1,
  }))
}

/** Peut-on lancer ? Il faut au moins deux équipes avec quelqu'un dedans */
export function teamsReady(players: Player[], count: number): boolean {
  if (!count) return true
  return membersByTeam(players, count).filter((row) => row.members.length > 0).length >= 2
}
