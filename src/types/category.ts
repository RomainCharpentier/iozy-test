export type Category = string // Catégories dynamiques

export interface CategoryInfo {
  id: Category
  name: string
  /** Son univers (`lib/game/universes`) ; '' : à part ; absent : celui de son identifiant */
  group?: string
  /** Son icône et son ton choisis (`lib/game/themeLook`) ; absents : ceux d'origine */
  icon?: string
  tone?: string
}

// Catégories par défaut (seront remplacées par celles du serveur)
export const DEFAULT_CATEGORIES: CategoryInfo[] = [
  { id: 'chansons', name: 'Chansons' },
  { id: 'series', name: 'Séries TV' },
  { id: 'animes', name: 'Animes OST' },
  { id: 'animes-openings', name: 'Animes openings' },
  { id: 'animes-endings', name: 'Animes endings' },
  { id: 'films', name: 'Films' },
  { id: 'jeux', name: 'Jeux vidéo' },
  { id: 'disney', name: 'Disney' },
  { id: 'dessins-animes', name: 'Dessins animés' },
  { id: 'films-animes', name: 'Films animés' },
  { id: 'youtubeurs', name: 'YouTubeurs' },
]

// Alias pour rétrocompatibilité
export const CATEGORIES = DEFAULT_CATEGORIES
