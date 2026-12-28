import type { GameType } from '@/services/prefsService'
import { modeOf } from '@/lib/game/modes'
import { readRules, rulesWithTeams } from '@/lib/game/rules'

/** Une partie lancée depuis cet appareil : ses réglages, pour la rejouer d'un geste */
export type RecentGame = Omit<GameType, 'id' | 'name'> & { solo?: boolean }

const KEY = 'iozytest-recent'
const RECENT_MAX = 3

/** Le jeu (Classique, Survie…) d'une partie gardée, telle qu'elle est ou enregistrée */
export const modeOfGame = (game: RecentGame) =>
  modeOf(rulesWithTeams(readRules(game.rules), game.teams))

/** Ce qui distingue deux parties à l'écran : le jeu, les thèmes, la durée, seul ou à plusieurs */
const keyOf = (game: RecentGame) =>
  JSON.stringify([
    modeOfGame(game).id,
    [...game.categories].sort(),
    game.questionCount,
    game.teams ?? 0,
    !!game.solo,
  ])

export function loadRecentGames(): RecentGame[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter(
      (g) =>
        Array.isArray(g?.categories) &&
        g.categories.length > 0 &&
        g.questionCount > 0 &&
        g.timeLimit > 0
    )
  } catch {
    return []
  }
}

/** La plus récente d'abord ; la même partie rejouée ne prend pas deux places */
export function rememberGame(game: RecentGame) {
  const others = loadRecentGames().filter((g) => keyOf(g) !== keyOf(game))
  try {
    localStorage.setItem(KEY, JSON.stringify([game, ...others].slice(0, RECENT_MAX)))
  } catch {
    // Stockage plein ou refusé : la partie se joue quand même
  }
}

/** Les dernières parties, sans celles que le joueur a déjà enregistrées */
export function recentBeside(saved: GameType[]): RecentGame[] {
  const kept = new Set(saved.map(keyOf))
  return loadRecentGames().filter((g) => !kept.has(keyOf(g)))
}
