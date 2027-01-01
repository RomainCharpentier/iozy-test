/**
 * Gestionnaires d'API REST pour les catégories
 */

import { loadCategories, addCategory, updateCategory, deleteCategory, THEME_GROUPS, THEME_TONES } from '../infrastructure/categoryRepository.js';
import { loadQuestions, takeCategory } from '../infrastructure/questionRepository.js';
import { questionKey } from '../domain/bank.js';
import { addManyToTrash } from '../infrastructure/trashRepository.js';

const isValidGroup = group => group === undefined || THEME_GROUPS.includes(group);
// Une icône inconnue du client laisse celle d'origine : sa forme suffit
const isValidLook = ({ icon, tone } = {}) =>
  (icon === undefined || (typeof icon === 'string' && /^[a-z]{1,20}$/.test(icon)))
  && (tone === undefined || THEME_TONES.includes(tone));

/**
 * GET /api/categories - Récupère toutes les catégories
 */
export async function getAllCategories(req, res) {
  try {
    const categories = await loadCategories({ recent: true });
    res.json(categories);
  } catch (error) {
    console.error('Erreur lors de la récupération des catégories:', error);
    res.status(500).json({ error: 'Erreur serveur lors de la récupération des catégories' });
  }
}

/**
 * POST /api/categories - Crée une nouvelle catégorie
 */
export async function createCategory(req, res) {
  try {
    const { id, name, group, icon, tone } = req.body;
    
    // Validation
    if (!id || !name) {
      return res.status(400).json({ error: 'Champs manquants: id, name requis' });
    }
    
    // Valider le format de l'ID (alphanumérique et tirets)
    if (!/^[a-z0-9-]+$/.test(id)) {
      return res.status(400).json({ error: 'L\'ID doit contenir uniquement des lettres minuscules, chiffres et tirets' });
    }
    
    if (!isValidGroup(group)) return res.status(400).json({ error: 'Groupe inconnu' });

    if (!isValidLook(req.body)) return res.status(400).json({ error: 'Icône ou couleur inconnue' });

    const category = await addCategory({ id, name, group, icon, tone });
    res.status(201).json(category);
  } catch (error) {
    console.error('Erreur lors de la création de la catégorie:', error);
    res.status(500).json({ error: error.message || 'Erreur serveur lors de la création de la catégorie' });
  }
}

/**
 * PUT /api/categories/:id - Met à jour une catégorie
 */
export async function updateCategoryHandler(req, res) {
  try {
    const { id } = req.params;
    const updates = req.body;
    if (!isValidGroup(updates?.group)) return res.status(400).json({ error: 'Groupe inconnu' });
    if (!isValidLook(updates)) return res.status(400).json({ error: 'Icône ou couleur inconnue' });
    
    const category = await updateCategory(id, updates);
    res.json(category);
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la catégorie:', error);
    res.status(500).json({ error: error.message || 'Erreur serveur lors de la mise à jour de la catégorie' });
  }
}

/**
 * DELETE /api/categories/:id - Supprime une catégorie.
 * S'il lui reste des extraits : 409 avec leur nombre, à confirmer par `?questions=delete`, qui
 * les met à la corbeille. Un extrait aussi rangé dans un autre thème y reste (`shared`).
 */
export async function removeCategory(req, res) {
  try {
    const { id } = req.params;
    if (!(await loadCategories()).some(c => c.id === id)) {
      return res.status(404).json({ error: 'Ce thème n’existe plus.' });
    }
    if (req.query.questions !== 'delete') {
      const bank = await loadQuestions();
      const inside = bank[id] ?? [];
      if (inside.length > 0) {
        const elsewhere = new Set(Object.entries(bank).flatMap(([theme, list]) => (theme === id ? [] : list.map(questionKey))));
        const shared = inside.filter(question => elsewhere.has(questionKey(question))).length;
        return res.status(409).json({ error: 'Ce thème contient des extraits.', count: inside.length - shared, shared });
      }
    } else {
      await takeCategory(id, addManyToTrash);
    }
    await deleteCategory(id);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur lors de la suppression de la catégorie:', error);
    res.status(500).json({ error: error.message || 'Erreur serveur lors de la suppression de la catégorie' });
  }
}
