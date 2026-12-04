/**
 * Routes publiques de la banque (F-02) : ce que l'accueil, le salon et la
 * partie ont besoin de savoir, sans une seule réponse liée à son extrait.
 * La banque entière (`GET /api/questions`) est réservée à qui peut l'éditer.
 */
import { loadQuestions } from '../infrastructure/questionRepository.js';
import { loadDeadKeys } from '../infrastructure/linkCheckRepository.js';
import { bankSummary, normalizeCategoryList, playableQuestions, suggestionsFor } from '../domain/bank.js';

const CATEGORIES_MAX = 100;

/** `?categories=a,b` → liste de thèmes, ou null. */
function categoriesFromQuery(value) {
  if (typeof value !== 'string' || value === '') return null;
  return normalizeCategoryList(value.split(',').slice(0, CATEGORIES_MAX));
}

/**
 * GET /api/bank/summary - nombre d'extraits jouables, par thème et par combinaison de
 * thèmes ; les liens morts (A-08) ne comptent pas
 */
export async function getBankSummary(req, res) {
  try {
    const [data, dead] = await Promise.all([loadQuestions(), loadDeadKeys()]);
    res.json(bankSummary(playableQuestions(data, dead)));
  } catch (error) {
    console.error('Erreur lors du résumé de la banque:', error);
    res.status(500).json({ error: 'Banque de questions illisible' });
  }
}

/**
 * GET /api/bank/suggestions?categories=a,b - réponses possibles des thèmes,
 * triées (l'autocomplétion de la partie)
 */
export async function getBankSuggestions(req, res) {
  const categories = categoriesFromQuery(req.query.categories);
  if (!categories) {
    return res.status(400).json({ error: 'Paramètre categories requis (thèmes séparés par des virgules)' });
  }
  try {
    res.json({ suggestions: suggestionsFor(playableQuestions(await loadQuestions()), categories) });
  } catch (error) {
    console.error('Erreur lors de la lecture des suggestions:', error);
    res.status(500).json({ error: 'Banque de questions illisible' });
  }
}
