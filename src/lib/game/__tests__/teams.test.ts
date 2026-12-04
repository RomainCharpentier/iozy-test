import { describe, expect, it } from 'vitest'
import { activeTeams, membersByTeam, teamLabel, teamStandings, teamsReady } from '@/lib/game/teams'
import type { Player } from '@/lib/game/types'

const p = (id: string, team?: string, extra: Partial<Player> = {}): Player =>
  ({ id, name: id.toUpperCase(), score: 0, team, ...extra }) as Player

describe('équipes', () => {
  it('0 = chacun pour soi, sinon les N premières équipes', () => {
    expect(activeTeams(0)).toEqual([])
    expect(activeTeams(3).map((t) => t.id)).toEqual(['rose', 'violet', 'cyan'])
    expect(teamLabel('ambre')).toBe('Équipe Ambre')
    expect(teamLabel(null)).toBe('Sans équipe')
  })

  it("range les joueurs par équipe, sans l'animateur", () => {
    const rows = membersByTeam(
      [p('a', 'rose'), p('b', 'violet'), p('h', 'rose', { isAnimator: true })],
      2
    )
    expect(rows.map((r) => r.members.map((m) => m.id))).toEqual([['a'], ['b']])
  })

  it('classe les équipes avec le rang de compétition et ignore les vides', () => {
    const players = [p('a', 'rose'), p('b', 'violet'), p('c', 'cyan')]
    const rows = teamStandings(players, 4, { rose: 300, violet: 300, cyan: 100 })
    expect(rows.map((r) => [r.team.id, r.rank])).toEqual([
      ['rose', 1],
      ['violet', 1],
      ['cyan', 3],
    ])
  })

  it('il faut deux équipes avec quelqu’un pour lancer', () => {
    expect(teamsReady([p('a', 'rose'), p('b', 'rose')], 2)).toBe(false)
    expect(teamsReady([p('a', 'rose'), p('b', 'violet')], 2)).toBe(true)
    expect(teamsReady([p('a')], 0)).toBe(true)
  })
})
