/**
 * Repository pour la gestion des catégories (storage.js : disque ou Redis)
 */
import path from 'path';
import { DATA_DIR } from './dataFile.js';
import { readJsonFile, writeJsonFile } from './jsonFile.js';

const CATEGORIES_FILE = path.join(DATA_DIR, 'categories.json');

// Catégories par défaut
const DEFAULT_CATEGORIES = [
  { id: 'chansons', name: 'Chansons', emoji: '🎵' },
  { id: 'series', name: 'Séries TV', emoji: '📺' },
  { id: 'animes', name: 'Animes', emoji: '🎌' },
  { id: 'films', name: 'Films', emoji: '🎬' },
  { id: 'jeux', name: 'Jeux vidéo', emoji: '🎮' },
];

/**
 * Charge les catégories (fichier absent : celles par défaut, enregistrées). Illisible = erreur,
 * jamais les catégories par défaut : la prochaine écriture effacerait les personnalisées.
 */
export async function loadCategories() {
  const categories = await readJsonFile(CATEGORIES_FILE, { empty: () => null, isValid: Array.isArray, label: 'Fichier des catégories' });
  if (!categories) {
    await saveCategories(DEFAULT_CATEGORIES);
    return DEFAULT_CATEGORIES;
  }
  // S'assurer que les catégories par défaut existent
  const existingIds = categories.map(c => c.id);
  const missingDefaults = DEFAULT_CATEGORIES.filter(c => !existingIds.includes(c.id));
  return [...categories, ...missingDefaults];
}

/**
 * Sauvegarde les catégories
 */
export async function saveCategories(categories) {
  await writeJsonFile(CATEGORIES_FILE, categories);
  return true;
}

/**
 * Ajoute une nouvelle catégorie
 */
export async function addCategory(category) {
  const categories = await loadCategories();
  
  // Vérifier si la catégorie existe déjà
  if (categories.find(c => c.id === category.id)) {
    throw new Error('Une catégorie avec cet ID existe déjà');
  }
  
  categories.push(category);
  await saveCategories(categories);
  return category;
}

/**
 * Met à jour une catégorie existante
 */
export async function updateCategory(categoryId, updates) {
  const categories = await loadCategories();
  const index = categories.findIndex(c => c.id === categoryId);
  
  if (index === -1) {
    throw new Error('Catégorie non trouvée');
  }
  
  categories[index] = { ...categories[index], ...updates };
  await saveCategories(categories);
  return categories[index];
}

/**
 * Supprime une catégorie
 */
export async function deleteCategory(categoryId) {
  // Empêcher la suppression des catégories par défaut
  const defaultIds = DEFAULT_CATEGORIES.map(c => c.id);
  if (defaultIds.includes(categoryId)) {
    throw new Error('Impossible de supprimer une catégorie par défaut');
  }
  
  const categories = await loadCategories();
  const filtered = categories.filter(c => c.id !== categoryId);
  await saveCategories(filtered);
  return true;
}
