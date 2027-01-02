/**
 * Le contrôle des liens pour l'éditeur (A-08) : routes gardées par writeGuard.
 * Les extraits morts sont exclus du jeu ; les signalés restent jouables.
 */
import { loadLinkChecks, deleteLinkCheck } from '../infrastructure/linkCheckRepository.js';
import { runLinkChecks, LinkCheckBusyError } from '../infrastructure/linkCheckRunner.js';
import { loadQuestions } from '../infrastructure/questionRepository.js';
import { questionKey } from '../domain/bank.js';

/** clé → { question, catégories } sur toute la banque */
function indexQuestions(questionsData) {
  const index = new Map();
  for (const [category, list] of Object.entries(questionsData)) {
    if (!Array.isArray(list)) continue;
    for (const question of list) {
      const key = questionKey(question);
      if (!key) continue;
      const entry = index.get(key) ?? { question, categories: new Set() };
      entry.categories.add(category);
      index.set(key, entry);
    }
  }
  return index;
}

/** @param fetchImpl le fetch de la vérification (injectable en test : jamais YouTube) */
export function createLinkHandlers({ fetchImpl = globalThis.fetch } = {}) {
  /** GET /api/links - les extraits morts, illisibles ou signalés qui existent encore */
  async function list(req, res) {
    try {
      const [checks, data] = await Promise.all([loadLinkChecks(), loadQuestions()]);
      const index = indexQuestions(data);
      const items = [];
      for (const [key, entry] of Object.entries(checks)) {
        if (entry?.status !== 'dead' && entry?.status !== 'reported' && !entry?.flags) continue;
        const found = index.get(key);
        if (!found) continue;
        const { question } = found;
        items.push({
          key,
          status: entry.status,
          checkedAt: entry.checkedAt ?? null,
          reports: entry.reports ?? 0,
          flags: entry.flags ?? 0,
          ...(entry.faults ? { faults: entry.faults } : {}),
          question: { id: question.id ?? null, answer: question.answer, mediaUrl: question.mediaUrl, category: [...found.categories] }
        });
      }
      res.json(items);
    } catch (error) {
      console.error('Contrôle des liens illisible', error);
      res.status(500).json({ error: 'Contrôle des liens illisible pour le moment' });
    }
  }

  /** POST /api/links/check - vérifie toute la banque maintenant, répond une fois fini */
  async function check(req, res) {
    try {
      res.json(await runLinkChecks({ fetchImpl }));
    } catch (error) {
      if (error instanceof LinkCheckBusyError) return res.status(409).json({ error: error.message });
      console.error('Contrôle des liens : échec', error);
      res.status(500).json({ error: 'La vérification a échoué' });
    }
  }

  /** DELETE /api/links/:key - l'éditeur a réparé ou gardé l'extrait */
  async function remove(req, res) {
    try {
      const removed = await deleteLinkCheck(String(req.params.key));
      if (!removed) return res.status(404).json({ error: 'Aucun signalement pour cet extrait.' });
      res.status(204).end();
    } catch (error) {
      console.error('Contrôle des liens : suppression impossible', error);
      res.status(500).json({ error: 'Impossible de retirer ce signalement' });
    }
  }

  return { list, check, remove };
}
