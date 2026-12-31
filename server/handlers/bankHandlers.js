/**
 * Routes publiques de la banque (F-02) : ce que l'accueil, le salon et la
 * partie ont besoin de savoir, sans une seule réponse liée à son extrait. La bibliothèque, elle,
 * montre les titres et leurs vidéos (choix du 2026-12-31), jamais pendant qu'une manche les cache.
 * La banque entière (`GET /api/questions`) est réservée à qui peut l'éditer.
 */
import { loadQuestions } from '../infrastructure/questionRepository.js';
import { loadDeadKeys } from '../infrastructure/linkCheckRepository.js';
import { bankSummary, normalizeCategoryList, playableQuestions, questionKey } from '../domain/bank.js';
import { dictionaryFor } from '../domain/answerDictionary.js';
import { artistsFor } from '../domain/artists.js';
import { libraryOf } from '../domain/library.js';
import { difficultyOf } from '../domain/difficulty.js';
import { loadExtractStats } from '../infrastructure/extractStatsRepository.js';

const CATEGORIES_MAX = 100;

/** `?categories=a,b` → liste de thèmes, ou null. */
function categoriesFromQuery(value) {
  if (typeof value !== 'string' || value === '') return null;
  return normalizeCategoryList(value.split(',').slice(0, CATEGORIES_MAX));
}

/** Réponses déjà calculées pour cette version de la banque (chaque salon les redemande) */
const computed = new WeakMap(); // banque → Map(clé → réponse)
const COMPUTED_MAX = 50;
function once(data, key, compute) {
  if (!computed.has(data)) computed.set(data, new Map());
  const known = computed.get(data);
  if (!known.has(key)) {
    if (known.size >= COMPUTED_MAX) known.delete(known.keys().next().value);
    known.set(key, compute());
  }
  return known.get(key);
}

/**
 * GET /api/bank/summary - nombre d'extraits jouables, par thème et par combinaison de
 * thèmes ; les liens morts (A-08) ne comptent pas
 */
export async function getBankSummary(req, res) {
  try {
    const [data, dead] = await Promise.all([loadQuestions({ recent: true }), loadDeadKeys()]);
    res.json(once(data, `résumé|${[...dead].join('|')}`, () => bankSummary(playableQuestions(data, dead))));
  } catch (error) {
    console.error('Erreur lors du résumé de la banque:', error);
    res.status(500).json({ error: 'Banque de questions illisible' });
  }
}

/** GET /api/library - les sons du jeu par œuvre ; les liens morts n'y sont pas */
export async function getLibrary(req, res) {
  try {
    const [data, dead] = await Promise.all([loadQuestions({ recent: true }), loadDeadKeys()]);
    res.json(once(data, `œuvres|${[...dead].join('|')}`, () => libraryOf(data, dead)));
  } catch (error) {
    console.error('Erreur lors de la lecture de la bibliothèque:', error);
    res.status(500).json({ error: 'Banque de questions illisible' });
  }
}

/**
 * GET /api/bank/suggestions?categories=a,b - réponses possibles des thèmes et leurres (A-03),
 * et artistes de leurs chansons, triés (l'autocomplétion de la partie)
 */
export async function getBankSuggestions(req, res) {
  const categories = categoriesFromQuery(req.query.categories);
  if (!categories) {
    return res.status(400).json({ error: 'Paramètre categories requis (thèmes séparés par des virgules)' });
  }
  try {
    const data = await loadQuestions({ recent: true });
    res.json(once(data, `mots|${[...categories].sort().join('\u0000')}`, () => {
      const questions = playableQuestions(data);
      return { suggestions: dictionaryFor(questions, categories), artists: artistsFor(questions, categories) };
    }));
  } catch (error) {
    console.error('Erreur lors de la lecture des suggestions:', error);
    res.status(500).json({ error: 'Banque de questions illisible' });
  }
}

/**
 * GET /api/bank/difficulty (éditeur, D-02) - `{ [questionKey]: difficultyOf(...) }` pour
 * les extraits joués encore dans la banque ; un extrait absent n'a jamais été joué.
 */
export async function getBankDifficulty(req, res) {
  try {
    const [data, stats] = await Promise.all([loadQuestions(), loadExtractStats()]);
    const result = {};
    for (const question of playableQuestions(data)) {
      const key = questionKey(question);
      if (key != null && Object.prototype.hasOwnProperty.call(stats, key)) result[key] = difficultyOf(stats[key]);
    }
    res.json(result);
  } catch (error) {
    console.error('Erreur lors de la lecture de la difficulté:', error);
    res.status(500).json({ error: 'Statistiques illisibles pour le moment' });
  }
}
