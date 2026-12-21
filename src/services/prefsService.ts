/**
 * Thèmes préférés et types de partie : avec un compte, sur le serveur (tous ses appareils) ;
 * sans compte, sur l'appareil. À la première connexion, ceux de l'appareil passent au compte.
 */
import { accountApi, type GamePrefs, type GameType } from '@/api/account'

export type { GamePrefs, GameType }

const KEY = 'iozytest-prefs'
export const EMPTY_PREFS: GamePrefs = { favoriteThemes: [], gameTypes: [] }

const isEmpty = (prefs: GamePrefs) => !prefs.favoriteThemes.length && !prefs.gameTypes.length

function readDevice(): GamePrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return {
      favoriteThemes: Array.isArray(raw?.favoriteThemes) ? raw.favoriteThemes : [],
      gameTypes: Array.isArray(raw?.gameTypes) ? raw.gameTypes : [],
    }
  } catch {
    return EMPTY_PREFS
  }
}

export async function loadPrefs(signedIn: boolean): Promise<GamePrefs> {
  if (!signedIn) return readDevice()
  const saved = await accountApi.prefs()
  const device = readDevice()
  return isEmpty(saved) && !isEmpty(device) ? accountApi.savePrefs(device) : saved
}

/** Rend les préférences telles que gardées (le serveur écarte ce qui sort des bornes) */
export async function savePrefs(prefs: GamePrefs, signedIn: boolean): Promise<GamePrefs> {
  if (signedIn) return accountApi.savePrefs(prefs)
  localStorage.setItem(KEY, JSON.stringify(prefs))
  return prefs
}

/** Un identifiant court pour un nouveau type de partie (`[a-z0-9-]`, comme le serveur l'exige) */
export const newGameTypeId = () =>
  `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
