/**
 * « À vérifier » (A-02) : les écritures qu'un hôte a acceptées en soirée, que l'éditeur
 * ajoute ou non aux réponses acceptées de l'extrait. Routes gardées par writeGuard.
 */
import { loadContests, deleteContest } from '../infrastructure/contestRepository.js';

/** GET /api/review - la file, la plus récente en premier */
export async function getReview(req, res) {
  const list = await loadContests();
  res.json([...list].reverse());
}

/** DELETE /api/review/:id - proposition traitée (ajoutée à l'extrait ou écartée) */
export async function removeReviewItem(req, res) {
  try {
    const removed = await deleteContest(String(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'Proposition déjà traitée' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    console.error('À vérifier : suppression impossible', error);
    res.status(500).json({ error: 'Impossible de retirer la proposition' });
  }
}
