import { Library, ListMusic, Play, Shirt, UserCog, Users, type LucideIcon } from 'lucide-react'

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
  /** Montrée seulement à un compte admin (la gestion des utilisateurs) */
  adminOnly?: boolean
}

/**
 * Les destinations globales de l'app — UNE seule liste, lue par la barre de
 * bureau et par la barre d'onglets mobile (même principe qu'IozyCore : deux
 * copies « tenues à jour à la main » finissent toujours par diverger).
 *
 * Trois entrées pour tout le monde : jouer, les sons du jeu, ses amis. « Éditeur » pour qui gère
 * la banque de sons, « Skins » (l'atelier des skins) et « Utilisateurs » pour un admin. Le Profil
 * s'ouvre par l'avatar, les réglages et le thème par l'en-tête.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Jouer',
    icon: Play,
    activeWhen: (p) => p === '/' || p.startsWith('/salon') || p.startsWith('/rejoindre'),
  },
  {
    to: '/bibliotheque',
    label: 'Bibliothèque',
    icon: Library,
    activeWhen: (p) => p.startsWith('/bibliotheque'),
  },
  {
    to: '/amis',
    label: 'Amis',
    icon: Users,
    activeWhen: (p) => p.startsWith('/amis') || p.startsWith('/soirees'),
  },
  {
    to: '/editeur',
    label: 'Éditeur',
    icon: ListMusic,
    activeWhen: (p) => p.startsWith('/editeur'),
    editorOnly: true,
  },
  {
    to: '/atelier-skins',
    label: 'Skins',
    icon: Shirt,
    activeWhen: (p) => p.startsWith('/atelier-skins'),
    adminOnly: true,
  },
  {
    to: '/utilisateurs',
    label: 'Utilisateurs',
    icon: UserCog,
    activeWhen: (p) => p.startsWith('/utilisateurs'),
    adminOnly: true,
  },
]

/** Les destinations à montrer : l'éditeur si `canEdit`, les utilisateurs si `isAdmin`. */
export function visibleNavItems(canEdit: boolean | undefined, isAdmin = false): NavItem[] {
  return NAV_ITEMS.filter(
    (item) => (!item.editorOnly || canEdit === true) && (!item.adminOnly || isAdmin)
  )
}

/** Le libellé de la destination qui contient `pathname` — pour un lien retour
 *  qui NOMME où il mène, jamais « Retour » tout court. */
export function destinationLabelFor(pathname: string | undefined): { to: string; label: string } {
  if (pathname?.startsWith('/reglages')) return { to: '/reglages', label: 'Réglages' }
  if (pathname?.startsWith('/profil')) return { to: '/profil', label: 'Profil' }
  const item = pathname ? NAV_ITEMS.find((i) => i.activeWhen(pathname)) : undefined
  return item ? { to: item.to, label: item.label } : { to: '/', label: 'Jouer' }
}
