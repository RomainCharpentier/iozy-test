/**
 * Repository pour la gestion des catégories (storage.js : disque ou Redis)
 */
import { setThemeGroups } from '../domain/answerDictionary.js';
import { dataFilePath } from './dataFile.js';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';

const categoriesFile = () => dataFilePath('CATEGORIES_FILE', 'categories.json');
// Deux modifications en même temps : la seconde relit après la première, rien ne se perd
const withWriteLock = createWriteLock();

// Catégories par défaut
const DEFAULT_CATEGORIES = [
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
];

/** Les groupes du jeu (`src/lib/game/universes.ts`) ; '' : le thème est à part. Sans `group`, celui de son id */
export const THEME_GROUPS = ['animes', 'musique', 'disney', 'ecrans', 'jeux', ''];

/** Les couleurs d'un thème (`THEME_TONES`, `src/lib/game/themeLook.ts`) */
export const THEME_TONES = ['pink', 'violet', 'cyan', 'green', 'amber'];

/**
 * Une catégorie par défaut absente de la liste revient, après celle qui la précède ; supprimée,
 * elle y reste en `{ id, removed: true }`, et ne revient pas.
 */
// Anciens noms par défaut : un thème qui les porte encore prend le nouveau (un nom choisi reste)
const RENAMED_DEFAULTS = { animes: 'Animes' };

export function withDefaultCategories(categories) {
  const merged = categories.map(c => {
    const renamed = RENAMED_DEFAULTS[c.id] === c.name && DEFAULT_CATEGORIES.find(d => d.id === c.id);
    return renamed ? { ...c, name: renamed.name } : c;
  });
  DEFAULT_CATEGORIES.forEach((category, i) => {
    if (merged.some(c => c.id === category.id)) return;
    const before = DEFAULT_CATEGORIES[i - 1]?.id;
    merged.splice(merged.findIndex(c => c.id === before) + 1, 0, category);
  });
  return merged;
}

/**
 * Charge les catégories (fichier absent : celles par défaut, enregistrées). Illisible = erreur,
 * jamais les catégories par défaut : la prochaine écriture effacerait les personnalisées.
 */
export async function loadCategories(options) {
  return (await readAll(options)).filter(c => !c.removed);
}

/** Les catégories enregistrées, celles par défaut supprimées comprises : à lire avant d'écrire */
async function readAll({ recent = false } = {}) {
  const categories = await readJsonFile(categoriesFile(), { empty: () => null, isValid: Array.isArray, label: 'Fichier des catégories', recent });
  if (!categories) {
    await saveCategories(DEFAULT_CATEGORIES);
    return DEFAULT_CATEGORIES;
  }
  shareGroups(categories);
  return withDefaultCategories(categories);
}

/** Le jeu lit le genre d'un thème ajouté dans son groupe ; un thème d'origine garde le sien */
function shareGroups(categories) {
  setThemeGroups(categories.filter(c => !DEFAULT_CATEGORIES.some(d => d.id === c.id)));
}

/**
 * Sauvegarde les catégories
 */
export async function saveCategories(categories) {
  await writeJsonFile(categoriesFile(), categories);
  shareGroups(categories);
  return true;
}

/**
 * Ajoute une nouvelle catégorie
 */
export function addCategory(category) {
  return withWriteLock(async () => {
    // Une catégorie par défaut supprimée peut être recréée
    const categories = (await readAll()).filter(c => !(c.removed && c.id === category.id));

    // Vérifier si la catégorie existe déjà
    if (categories.find(c => c.id === category.id)) {
      throw new Error('Une catégorie avec cet ID existe déjà');
    }

    categories.push(category);
    await saveCategories(categories);
    return category;
  });
}

/**
 * Met à jour une catégorie existante
 */
export function updateCategory(categoryId, updates) {
  return withWriteLock(async () => {
    const categories = await readAll();
    const index = categories.findIndex(c => c.id === categoryId && !c.removed);

    if (index === -1) {
      throw new Error('Catégorie non trouvée');
    }

    categories[index] = { ...categories[index], ...updates, id: categoryId };
    await saveCategories(categories);
    return categories[index];
  });
}

/**
 * Supprime une catégorie (ses extraits : `takeCategory`, questionRepository)
 */
export function deleteCategory(categoryId) {
  return withWriteLock(async () => {
    const categories = (await readAll()).filter(c => c.id !== categoryId);
    if (DEFAULT_CATEGORIES.some(c => c.id === categoryId)) categories.push({ id: categoryId, removed: true });
    await saveCategories(categories);
    return true;
  });
}
