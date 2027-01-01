/**
 * Gestionnaires d'API REST pour les questions
 */

import {
  loadQuestions,
  addQuestion,
  replaceQuestion,
  deleteQuestion,
  takeQuestion,
  saveQuestions,
  CorruptedQuestionsFileError,
  InvalidQuestionsDataError,
  QuestionNotFoundError,
  QuestionConflictError,
  DuplicateQuestionError
} from '../infrastructure/questionRepository.js';
import { addToTrash, removeFromTrash } from '../infrastructure/trashRepository.js';
import { clearFlags, deleteLinkCheck } from '../infrastructure/linkCheckRepository.js';
import { questionKey } from '../domain/bank.js';

/**
 * Réponse d'erreur commune : 400 pour des données invalides,
 * 500 explicite si le fichier est corrompu (aucune écriture effectuée)
 */
function sendRepositoryError(res, error, fallbackMessage) {
  if (error instanceof InvalidQuestionsDataError) {
    return res.status(400).json({ error: 'Erreurs de validation', details: [error.message] });
  }
  if (error instanceof CorruptedQuestionsFileError) {
    return res.status(500).json({
      error: 'Fichier de questions corrompu : aucune modification enregistrée',
      details: error.message
    });
  }
  return res.status(500).json({ error: fallbackMessage });
}

/**
 * GET /api/questions - Récupère toutes les questions
 */
export async function getAllQuestions(req, res) {
  try {
    const questionsData = await loadQuestions();
    res.json(questionsData);
  } catch (error) {
    console.error('Erreur lors de la récupération des questions:', error);
    sendRepositoryError(res, error, 'Erreur serveur lors de la récupération des questions');
  }
}

/**
 * Valide le corps d'une question (création ou modification).
 * Retourne la liste des erreurs, vide si la question est valide.
 */
export function validateQuestion(question) {
  const errors = [];

  if (!question || typeof question !== 'object' || Array.isArray(question)) {
    return ['Le corps de la requête doit être une question'];
  }

  if (!question.mediaUrl || typeof question.mediaUrl !== 'string' || question.mediaUrl.trim() === '') {
    errors.push('mediaUrl est requis et doit être une chaîne non vide');
  }

  if (!question.answer || typeof question.answer !== 'string' || question.answer.trim() === '') {
    errors.push('answer est requis et doit être une chaîne non vide');
  }

  if (!question.category) {
    errors.push('category est requis');
  } else {
    // Vérifier que category est soit une string soit un array de strings
    const isValidCategory = typeof question.category === 'string' ||
      (Array.isArray(question.category) && question.category.length > 0 &&
       question.category.every(cat => typeof cat === 'string' && cat.trim() !== ''));
    if (!isValidCategory) {
      errors.push('category doit être une chaîne ou un tableau de chaînes non vides');
    }
  }

  // Validation de l'URL YouTube
  if (typeof question.mediaUrl === 'string' && question.mediaUrl) {
    const isYouTube = question.mediaUrl.includes('youtube.com') || question.mediaUrl.includes('youtu.be');
    if (!isYouTube) {
      errors.push('Seules les URLs YouTube sont supportées pour l\'instant');
    } else {
      // Validation basique du format URL
      try {
        const urlWithProtocol = question.mediaUrl.startsWith('http://') || question.mediaUrl.startsWith('https://')
          ? question.mediaUrl
          : `https://${question.mediaUrl}`;
        new URL(urlWithProtocol);
      } catch {
        errors.push('Format d\'URL invalide');
      }
    }
  }

  return errors;
}

/** Un ajout refusé ou raté : 409 si la vidéo est déjà dans la banque */
export function sendCreateError(res, error) {
  if (error instanceof DuplicateQuestionError) {
    return res.status(409).json({ error: error.message, duplicate: true });
  }
  console.error('Erreur lors de l\'ajout de la question:', error);
  return sendRepositoryError(res, error, 'Erreur serveur lors de l\'ajout de la question');
}

/**
 * POST /api/questions - Ajoute une nouvelle question
 */
export async function createQuestion(req, res) {
  try {
    const question = req.body;
    const errors = validateQuestion(question);
    if (errors.length > 0) {
      return res.status(400).json({
        error: 'Erreurs de validation',
        details: errors
      });
    }

    const savedQuestion = await addQuestion(question);
    res.status(201).json(savedQuestion);
  } catch (error) {
    sendCreateError(res, error);
  }
}

/**
 * PUT /api/questions/:id - Remplace une question existante par sa nouvelle version,
 * en une seule écriture (jamais de suppression sans recréation)
 */
export async function updateQuestion(req, res) {
  try {
    const { id } = req.params;
    const question = req.body;
    const errors = validateQuestion(question);
    if (errors.length > 0) {
      return res.status(400).json({
        error: 'Erreurs de validation',
        details: errors
      });
    }

    const previous = Object.values(await loadQuestions()).flat().find(q => questionKey(q) === id);
    const savedQuestion = await replaceQuestion(id, question);
    // Autre vidéo : « Lien mort » parlait de l'ancienne, et l'extrait resterait hors du tirage
    const swapped = previous && previous.mediaUrl !== savedQuestion.mediaUrl;
    await (swapped ? deleteLinkCheck(id) : clearFlags(id))
      .catch(error => console.error('État du lien non effacé :', error.message));
    res.json(savedQuestion);
  } catch (error) {
    console.error('Erreur lors de la modification de la question:', error);
    if (error instanceof QuestionNotFoundError) {
      return res.status(404).json({ error: 'Question introuvable : elle a peut-être été supprimée entre-temps' });
    }
    if (error instanceof QuestionConflictError) {
      return res.status(409).json({
        error: 'Cette question a été modifiée ailleurs entre-temps.',
        current: error.current
      });
    }
    sendRepositoryError(res, error, 'Erreur serveur lors de la modification de la question');
  }
}

/**
 * DELETE /api/questions/:id - Supprime une question.
 * Avec `?category` : la retire de ce thème seulement. Sans : la retire de tous ses thèmes
 * et la met à la corbeille (A-09.3), écrite avant la banque ; `trashed` le dit.
 */
export async function removeQuestion(req, res) {
  try {
    const { id } = req.params;
    const { category } = req.query;
    
    if (!id) {
      return res.status(400).json({ error: 'ID de question requis' });
    }
    
    if (category) {
      await deleteQuestion(id, category);
      return res.json({ success: true });
    }
    const taken = await takeQuestion(id, {
      beforeWrite: question => addToTrash(questionKey(question), question),
      onWriteError: question => removeFromTrash(questionKey(question))
    });
    res.json({ success: true, trashed: taken !== null });
  } catch (error) {
    console.error('Erreur lors de la suppression de la question:', error);
    if (error instanceof CorruptedQuestionsFileError) {
      return sendRepositoryError(res, error);
    }
    const statusCode = error.message?.includes('not found') ? 404 : 500;
    res.status(statusCode).json({ 
      error: 'Erreur serveur lors de la suppression de la question',
      details: error.message 
    });
  }
}

/**
 * PUT /api/questions - Met à jour toutes les questions (pour compatibilité)
 */
export async function updateAllQuestions(req, res) {
  try {
    const questionsData = req.body;
    await saveQuestions(questionsData);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur lors de la mise à jour des questions:', error);
    sendRepositoryError(res, error, 'Erreur serveur lors de la mise à jour des questions');
  }
}




