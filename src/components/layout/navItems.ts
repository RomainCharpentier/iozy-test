import { CalendarHeart, Library, Play, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Les routes qui allument aussi cette entrée (la page des thèmes et le
   *  salon restent sous « Jouer ») : `NavLink` seul ne compare qu'un préfixe. */
  activeWhen: (pathname: string) => boolean
  /** Montrée seulement à qui peut éditer la banque (A-12) : un invité ne
   *  tombe pas sur la liste des réponses. */
  editorOnly?: boolean
}

/**
 * Les destinations globales de l'app — UNE seule liste, lue par la barre de
 * bureau et par la barre d'onglets mobile (même principe qu'IozyCore : deux
 * copies « tenues à jour à la main » finissent toujours par diverger).
 *
 * Trois entrées (Q-13) : ce qu'on fait avec l'app (jouer), ce qui la nourrit
 * (les packs) et ce qu'elle garde (les soirées, N-02). Les réglages et le
 * thème ne sont pas des destinations, ce sont des raccourcis de l'en-tête.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Jouer',
    icon: Play,
    activeWhen: (p) => p === '/' || p.startsWith('/salon') || p.startsWith('/rejoindre'),
  },
  {
    to: '/packs',
    label: 'Packs',
    icon: Library,
    activeWhen: (p) => p.startsWith('/packs'),
  },
  {
    to: '/soirees',
    label: 'Soirées',
    icon: CalendarHeart,
    activeWhen: (p) => p.startsWith('/soirees'),
  },
]

/** Les destinations à montrer : l'éditeur seulement si `canEdit` vaut vrai. */
export function visibleNavItems(canEdit: boolean | undefined): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.editorOnly || canEdit === true)
}

/** Le libellé de la destination qui contient `pathname` — pour un lien retour
 *  qui NOMME où il mène, jamais « Retour » tout court. */
export function destinationLabelFor(pathname: string | undefined): { to: string; label: string } {
  if (pathname?.startsWith('/reglages')) return { to: '/reglages', label: 'Réglages' }
  const item = pathname ? NAV_ITEMS.find((i) => i.activeWhen(pathname)) : undefined
  return item ? { to: item.to, label: item.label } : { to: '/', label: 'Jouer' }
}
