import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { settingsService } from '@/services/settingsService'

/**
 * Le compte Iozy, un seul pour tout le site : celui d'IozyCore. Même site,
 * même cookie, l'API d'IozyCore dit qui est connecté (401 sinon, et une
 * visite sans compte compte pour rien). Quand il y a un compte, son pseudo
 * EST le nom de joueur : plus d'écran « ton nom », plus de nom à retaper.
 * Sans compte, les invités gardent le nom libre, enregistré sur l'appareil.
 *
 * Seule à la racine (dev, Vercel), l'app n'a pas d'IozyCore à côté : personne.
 * Et IozyCore injoignable ne bloque jamais IozyTest : au pire, pas de compte.
 */
export interface IozyAccount {
  pseudo: string
  /**
   * Le son du blindtest réglé sur le compte (profil commun d'Iozy), ou null
   * quand le compte ne l'a jamais réglé : l'appareil garde alors le sien.
   */
  sound: AccountSound | null
  /**
   * Le thème choisi sur le compte (DR-13, profil commun d'Iozy), ou null quand
   * il suit le système ou n'a jamais été choisi : l'appareil garde alors le sien.
   */
  appearance: AccountAppearance | null
}

export type AccountAppearance = 'dark' | 'light'

function lireApparence(valeur: unknown): AccountAppearance | null {
  if (valeur === 'DARK') return 'dark'
  if (valeur === 'LIGHT') return 'light'
  return null
}

/** Le son tel que le compte le garde : activé ou non, volume de 0 à 100. */
export interface AccountSound {
  enabled: boolean
  volume: number
}

function lireSon(valeur: unknown): AccountSound | null {
  if (!valeur || typeof valeur !== 'object') return null
  const { enabled, volume } = valeur as { enabled?: unknown; volume?: unknown }
  if (typeof enabled !== 'boolean' || typeof volume !== 'number') return null
  return { enabled, volume: Math.min(100, Math.max(0, Math.round(volume))) }
}

/** La longueur maximale d'un nom de joueur (voir UsernamePage). */
const MAX_PLAYER_NAME = 20
const ACCOUNT_TIMEOUT_MS = 3000

function standalone(): boolean {
  return import.meta.env.BASE_URL === '/'
}

/**
 * Ce que dit IozyCore : un compte, personne (401/403, visite, pas de pseudo),
 * ou rien du tout (réseau, délai dépassé, 5xx, réponse illisible). Les deux
 * derniers cas ne se confondent pas : une panne ne déconnecte personne.
 */
export type IozyAccountLookup =
  | { status: 'account'; account: IozyAccount }
  | { status: 'none' }
  | { status: 'unreachable' }

export async function lookupIozyAccount(): Promise<IozyAccountLookup> {
  if (standalone()) return { status: 'none' }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ACCOUNT_TIMEOUT_MS)
  try {
    const response = await fetch('/api/auth/me', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (response.status === 401 || response.status === 403) return { status: 'none' }
    if (!response.ok) return { status: 'unreachable' }
    const compte = (await response.json()) as {
      pseudo?: unknown
      invite?: unknown
      preferences?: { blindtestSound?: unknown; appearance?: unknown } | null
    }
    if (compte.invite || typeof compte.pseudo !== 'string' || !compte.pseudo.trim()) {
      return { status: 'none' }
    }
    return {
      status: 'account',
      account: {
        pseudo: compte.pseudo.trim(),
        sound: lireSon(compte.preferences?.blindtestSound),
        appearance: lireApparence(compte.preferences?.appearance),
      },
    }
  } catch {
    return { status: 'unreachable' }
  } finally {
    clearTimeout(timer)
  }
}

/** Le compte connecté, ou null : sans compte, en visite, hors site, ou IozyCore muet. */
export async function fetchIozyAccount(): Promise<IozyAccount | null> {
  const lookup = await lookupIozyAccount()
  return lookup.status === 'account' ? lookup.account : null
}

/**
 * Le son du compte devient celui de l'appareil : le compte fait foi quand il
 * en a un, et la copie locale sert de secours (sans compte, ou IozyCore muet).
 */
export function adoptAccountSound(sound: AccountSound | null): void {
  if (!sound) return
  const settings = settingsService.getSettings()
  if (settings.soundEnabled !== sound.enabled || settings.soundVolume !== sound.volume) {
    settingsService.saveSettings({ soundEnabled: sound.enabled, soundVolume: sound.volume })
  }
}

/** Le jeton anti-CSRF que l'API d'IozyCore pose dans un cookie lisible (même site). */
function jetonCsrf(): string | undefined {
  return document.cookie
    .split('; ')
    .find((morceau) => morceau.startsWith('XSRF-TOKEN='))
    ?.slice('XSRF-TOKEN='.length)
}

/**
 * Enregistre le son sur le compte (le même réglage que le profil d'IozyCore).
 * Rend false quand le compte n'a pas répondu : le réglage reste alors sur
 * l'appareil, et l'écran le dit.
 */
export function saveAccountSound(sound: AccountSound): Promise<boolean> {
  return saveAccountPreferences({ blindtestSound: sound })
}

/** Le thème part sur le compte (DR-13) : IozyCore et les autres appareils le reprennent. */
export function saveAccountAppearance(theme: AccountAppearance): Promise<boolean> {
  return saveAccountPreferences({ appearance: theme === 'dark' ? 'DARK' : 'LIGHT' })
}

/** Le thème du compte devient celui de l'appareil, s'il en a un. */
export function adoptAccountAppearance(appearance: AccountAppearance | null): void {
  if (!appearance) return
  if (settingsService.getSetting('theme') !== appearance) {
    settingsService.updateSetting('theme', appearance)
  }
}

/** PATCH /api/auth/me : seuls les champs nommés changent (IozyCore fusionne) */
async function saveAccountPreferences(preferences: Record<string, unknown>): Promise<boolean> {
  if (standalone()) return false
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ACCOUNT_TIMEOUT_MS)
  const jeton = jetonCsrf()
  try {
    const response = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(jeton ? { 'X-XSRF-TOKEN': decodeURIComponent(jeton) } : {}),
      },
      body: JSON.stringify({ preferences }),
      signal: controller.signal,
    })
    return response.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** Le pseudo du compte devient le nom de joueur enregistré, s'il ne l'est pas déjà. */
export function adoptAccountName(pseudo: string): string {
  const name = pseudo.trim().slice(0, MAX_PLAYER_NAME)
  const settings = settingsService.getSettings()
  if (settings.username !== name || !settings.usernameFromAccount) {
    settingsService.saveSettings({ username: name, usernameFromAccount: true })
  }
  return name
}

/**
 * Plus de compte : un nom qui venait d'un compte part avec lui, la porte
 * redemandera un nom. Un nom choisi par un invité reste, c'est le sien.
 */
export function dropAccountName(): void {
  if (settingsService.getSetting('usernameFromAccount')) {
    settingsService.saveSettings({ username: '', usernameFromAccount: false })
  }
}

/** La porte d'IozyCore, qui ramène ici une fois connecté (`next` : un chemin du site). */
export function loginUrl(returnTo: string): string {
  return `/core/?next=${encodeURIComponent(returnTo)}`
}

/** Le profil du compte, sur IozyCore : c'est là que le pseudo se change, et le son aussi. */
export const PROFILE_URL = '/core/profile'

const IozyAccountContext = createContext<IozyAccount | null>(null)

/**
 * Demande une fois qui est connecté, adopte son pseudo, puis monte l'app :
 * un aller-retour au plus, et tout l'arbre lit le bon nom d'emblée.
 */
export function IozyAccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<IozyAccount | null | undefined>(() =>
    standalone() ? null : undefined
  )

  useEffect(() => {
    if (account !== undefined) return
    let alive = true
    lookupIozyAccount().then((lookup) => {
      if (!alive) return
      if (lookup.status === 'account') {
        adoptAccountName(lookup.account.pseudo)
        adoptAccountSound(lookup.account.sound)
        adoptAccountAppearance(lookup.account.appearance)
        setAccount(lookup.account)
        return
      }
      // Seule une vraie absence de session retire le nom du compte. IozyCore en
      // panne ou lent : le joueur garde le nom de sa dernière visite et joue.
      if (lookup.status === 'none') dropAccountName()
      setAccount(null)
    })
    return () => {
      alive = false
    }
  }, [account])

  if (account === undefined) return null
  return <IozyAccountContext.Provider value={account}>{children}</IozyAccountContext.Provider>
}

/** Le compte Iozy connecté, ou null. */
export function useIozyAccount(): IozyAccount | null {
  return useContext(IozyAccountContext)
}
