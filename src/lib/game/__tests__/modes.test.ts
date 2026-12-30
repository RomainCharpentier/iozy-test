import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { GAME_MODES, isSongTheme, modeOf, withMode } from '../modes'
import { DEFAULT_RULES, rulesWithTeams } from '../rules'

describe('les six jeux', () => {
  it('chaque jeu se retrouve dans les règles qu’il pose, d’où qu’on vienne', () => {
    for (const from of GAME_MODES) {
      const before = withMode(DEFAULT_RULES, from.id)
      for (const to of GAME_MODES) expect(modeOf(withMode(before, to.id)).id).toBe(to.id)
    }
  })

  it('garde les autres choix de l’hôte', () => {
    const mine = {
      ...DEFAULT_RULES,
      hintAtStart: true,
      typingHelp: false,
      lastPicks: true,
      attempts: 5,
    }
    for (const mode of GAME_MODES) {
      expect(withMode(mine, mode.id)).toMatchObject({
        hintAtStart: true,
        typingHelp: false,
        lastPicks: true,
        attempts: 5,
      })
    }
  })

  it('le départ est « Classique » ; en équipes, « Survie » redevient le jeu d’en dessous', () => {
    expect(modeOf(DEFAULT_RULES).id).toBe('classic')
    expect(modeOf(rulesWithTeams(withMode(DEFAULT_RULES, 'survival'), 2)).id).toBe('classic')
  })

  it('des manches spéciales « Parfois » ne font pas « Folie »', () => {
    expect(modeOf({ ...DEFAULT_RULES, specials: 'sometimes' }).id).toBe('classic')
    expect(modeOf({ ...DEFAULT_RULES, specials: 'often', variants: [] }).id).toBe('classic')
  })

  it('« Artistes » ne garde que les thèmes de chansons', () => {
    const themes = ['chansons', 'chansons:Rock', 'youtubeurs', 'animes-openings', 'disney', 'jeux']
    expect(themes.filter(isSongTheme)).toEqual(['chansons', 'chansons:Rock', 'youtubeurs'])
  })

  it('les images existent', () => {
    for (const { decor, chibi } of GAME_MODES) {
      expect(existsSync(`public/decors/${decor}.webp`)).toBe(true)
      expect(existsSync(`public/avatars/${chibi.avatar}/${chibi.outfit}/happy.webp`)).toBe(true)
    }
  })
})
