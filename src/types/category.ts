export type Category = string // Catégories dynamiques

export interface CategoryInfo {
  id: Category
  name: string
  emoji: string // Stocke un emoji (ex: "🎵") ou un ID d'icône pour rétrocompatibilité
}

// Catégories par défaut (seront remplacées par celles du serveur)
export const DEFAULT_CATEGORIES: CategoryInfo[] = [
  { id: 'chansons', name: 'Chansons', emoji: '🎵' },
  { id: 'series', name: 'Séries TV', emoji: '📺' },
  { id: 'animes', name: 'Animes OST', emoji: '🎌' },
  { id: 'animes-openings', name: 'Animes openings', emoji: '🌅' },
  { id: 'animes-endings', name: 'Animes endings', emoji: '🌙' },
  { id: 'films', name: 'Films', emoji: '🎬' },
  { id: 'jeux', name: 'Jeux vidéo', emoji: '🎮' },
  { id: 'disney', name: 'Disney', emoji: '🏰' },
  { id: 'dessins-animes', name: 'Dessins animés', emoji: '🖍️' },
  { id: 'films-animes', name: 'Films animés', emoji: '🍿' },
  { id: 'youtubeurs', name: 'YouTubeurs', emoji: '📹' },
]

// Alias pour rétrocompatibilité
export const CATEGORIES = DEFAULT_CATEGORIES
