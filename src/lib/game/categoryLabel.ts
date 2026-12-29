import type { CategoryInfo } from '@/types'

/** Au singulier pour les thèmes par défaut */
const LABELS: Record<string, string> = {
  series: 'Série TV',
  animes: 'Animé',
  'animes-openings': 'Opening d’animé',
  'animes-endings': 'Ending d’animé',
  chansons: 'Chanson',
  films: 'Film',
  jeux: 'Jeu vidéo',
  disney: 'Disney',
  'films-animes': 'Film animé',
  youtubeurs: 'YouTubeur',
}

/** Le thème d'un extrait tel qu'il s'annonce ; thème ajouté dans l'éditeur : son nom */
export const categoryLabel = (id: string, categories: CategoryInfo[]) =>
  LABELS[id] || categories.find((c) => c.id === id)?.name || 'Média'
