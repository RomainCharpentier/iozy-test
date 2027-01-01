import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { forgetKept } from '@/hooks/useKept'
import { settingsService } from '@/services/settingsService'
import * as accountService from '@/services/accountService'
import type { AccountChange, GameAccount } from '@/services/accountService'
import { isAvatarChoice } from '@/utils/playerAvatar'
import { reconnectSocket } from '@/utils/socket'

/**
 * Le compte du jeu : un compte par app, rien de commun avec IozyCore. Le serveur pose
 * un cookie de session HttpOnly ; ici on demande une fois qui est connecté.
 *
 * Avec un compte, son pseudo EST le nom de joueur et son avatar celui des parties
 * (copiés dans les réglages de l'appareil, que lisent salon et partie). Sans compte,
 * on joue avec le nom et l'avatar de l'appareil. Un serveur muet ne déconnecte personne.
 */
export type { GameAccount }

/** La longueur maximale d'un nom de joueur (voir NameSheet) */
const MAX_PLAYER_NAME = 20

/** Le compte devient le joueur de l'appareil : son pseudo et son avatar */
export function adoptAccount(account: GameAccount): void {
  const name = account.pseudo.trim().slice(0, MAX_PLAYER_NAME)
  const settings = settingsService.getSettings()
  const avatar = isAvatarChoice(account.avatar) ? account.avatar : settings.avatar
  if (settings.username !== name || !settings.usernameFromAccount || settings.avatar !== avatar) {
    settingsService.saveSettings({ username: name, usernameFromAccount: true, avatar })
  }
}

/**
 * Plus de compte : un nom qui venait d'un compte part avec lui, la porte redemandera
 * un nom. Un nom choisi sans compte reste, c'est le sien. L'avatar reste.
 */
export function dropAccountName(): void {
  if (settingsService.getSetting('usernameFromAccount')) {
    settingsService.saveSettings({ username: '', usernameFromAccount: false })
  }
}

/** Le dernier compte vu sur l'appareil, montré le temps que le serveur réponde */
const LAST_ACCOUNT_KEY = 'iozytest-account'

function lastAccount(): GameAccount | null {
  try {
    const stored = JSON.parse(localStorage.getItem(LAST_ACCOUNT_KEY) ?? 'null')
    return typeof stored?.pseudo === 'string' ? stored : null
  } catch {
    return null
  }
}

function keepLastAccount(account: GameAccount | null): void {
  try {
    if (account) localStorage.setItem(LAST_ACCOUNT_KEY, JSON.stringify(account))
    else localStorage.removeItem(LAST_ACCOUNT_KEY)
  } catch {
    // Stockage refusé : la prochaine visite attendra le serveur
  }
}

interface AccountContextValue {
  account: GameAccount | null
  signup: (pseudo: string, password: string, avatar: string) => Promise<GameAccount>
  login: (pseudo: string, password: string) => Promise<GameAccount>
  logout: () => Promise<void>
  /** Supprime le compte pour toujours ; le mot de passe est redemandé */
  deleteAccount: (current: string) => Promise<void>
  update: (change: AccountChange) => Promise<GameAccount>
  /** Relit le compte (niveau et look après une partie) */
  refresh: () => Promise<void>
}

const AccountContext = createContext<AccountContextValue | null>(null)

/**
 * L'app se monte tout de suite avec le dernier compte vu sur l'appareil (ou sans compte), et le
 * serveur, interrogé une fois, le confirme ou le retire. Elle n'attend sa réponse que si un
 * compte a servi ici sans y être gardé : le mauvais nom ne se montre jamais.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<GameAccount | null | undefined>(
    () => lastAccount() ?? (settingsService.getSetting('usernameFromAccount') ? undefined : null)
  )
  /** Connecté ou parti avant la première réponse du serveur : elle est périmée */
  const acted = useRef(false)

  useEffect(() => {
    let alive = true
    accountService.lookupAccount().then((lookup) => {
      if (!alive || acted.current) return
      if (lookup.status === 'account') {
        const { account: confirmed } = lookup
        adoptAccount(confirmed)
        // Inchangé : le même objet, pour ne rien relire
        setAccount((shown) =>
          JSON.stringify(shown) === JSON.stringify(confirmed) ? shown : confirmed
        )
      } else if (lookup.status === 'none') {
        dropAccountName()
        setAccount(null)
      } else {
        setAccount((shown) => shown ?? null)
      }
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (account !== undefined) keepLastAccount(account)
  }, [account])

  const enter = useCallback((next: GameAccount) => {
    acted.current = true
    adoptAccount(next)
    setAccount(next)
    return next
  }, [])

  const signIn = useCallback(
    (next: GameAccount) => {
      forgetKept()
      reconnectSocket()
      return enter(next)
    },
    [enter]
  )

  const leave = useCallback(() => {
    acted.current = true
    forgetKept()
    reconnectSocket()
    dropAccountName()
    setAccount(null)
  }, [])

  // Stable : la fin de partie relit le compte dans un effet, qui se relancerait sinon sans fin
  const refresh = useCallback(async () => {
    const lookup = await accountService.lookupAccount()
    if (lookup.status === 'account') enter(lookup.account)
  }, [enter])

  const value = useMemo<AccountContextValue>(
    () => ({
      account: account ?? null,
      signup: async (pseudo, password, avatar) =>
        signIn(await accountService.signup(pseudo, password, avatar)),
      login: async (pseudo, password) => signIn(await accountService.login(pseudo, password)),
      logout: async () => {
        await accountService.logout()
        leave()
      },
      deleteAccount: async (current) => {
        await accountService.deleteAccount(current)
        leave()
      },
      update: async (change) => enter(await accountService.updateAccount(change)),
      refresh,
    }),
    [account, enter, signIn, leave, refresh]
  )

  if (account === undefined) return null
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

const noRefresh = async () => {}

/** Relire le compte (après une partie) ; ne fait rien hors fournisseur (tests) */
export function useAccountRefresh(): () => Promise<void> {
  return useContext(AccountContext)?.refresh ?? noRefresh
}

/** Le compte connecté, ou null */
export function useAccount(): GameAccount | null {
  return useContext(AccountContext)?.account ?? null
}

/**
 * Changer de nom depuis une porte (salon, invitation) : avec un compte, son pseudo change
 * aussi. Rend null quand c'est fait (ou sans compte), sinon le message d'erreur à montrer.
 */
export function useAccountRename(): (name: string) => Promise<string | null> {
  const context = useContext(AccountContext)
  return useCallback(
    async (name: string) => {
      const trimmed = name.trim()
      if (!context?.account || trimmed === context.account.pseudo) return null
      try {
        await context.update({ pseudo: trimmed })
        return null
      } catch (caught) {
        return accountService.accountErrorOf(caught).message
      }
    },
    [context]
  )
}

/** Inscription, connexion, déconnexion, profil ; hors fournisseur (tests), une erreur claire */
export function useAccountActions(): Omit<AccountContextValue, 'account'> {
  const context = useContext(AccountContext)
  if (!context) throw new Error('useAccountActions hors de AccountProvider')
  return context
}
