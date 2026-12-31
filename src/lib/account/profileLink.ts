import { useLocation } from 'react-router-dom'

/** Ce qu'un lien vers le Profil emporte : d'où l'on vient, et si l'on a déjà un compte */
export interface ProfileLinkState {
  from?: string
  login?: boolean
}

/** L'état d'un lien vers le Profil ; déjà sur le Profil, la page d'origine reste la même */
export function useProfileLink(login = false): ProfileLinkState {
  const { pathname, state } = useLocation()
  const from = pathname.startsWith('/profil') ? (state as ProfileLinkState | null)?.from : pathname
  return { from, login }
}

/** L'invitation ou le salon quitté pour son compte : on y retourne une fois connecté */
export function gameToResume(state: unknown): string | null {
  const from = (state as ProfileLinkState | null)?.from
  return from && /^\/(rejoindre|salon)\/./.test(from) ? from : null
}
