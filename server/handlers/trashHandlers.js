/**
 * La corbeille des extraits (A-09.3) : routes gardées par writeGuard.
 * Un extrait y entre par `DELETE /api/questions/:id` sans `?category`.
 */
import { loadTrash, findTrashEntry, removeFromTrash } from '../infrastructure/trashRepository.js';
import { restoreQuestion, QuestionExistsError, InvalidQuestionsDataError } from '../infrastructure/questionRepository.js';

const GONE = 'Déjà restauré ou supprimé définitivement.';

/** GET /api/trash - la corbeille, la plus récente en premier */
export async function getTrash(req, res) {
  try {
    res.json(await loadTrash());
  } catch (error) {
    console.error('Corbeille illisible', error);
    res.status(500).json({ error: 'Corbeille illisible pour le moment' });
  }
}

/** POST /api/trash/:id/restore - remet l'extrait dans ses thèmes, avec le même id */
export async function restoreTrashItem(req, res) {
  try {
    const entry = await findTrashEntry(String(req.params.id));
    if (!entry) return res.status(404).json({ error: GONE });
    const saved = await restoreQuestion(entry.question);
    await removeFromTrash(entry.id);
    res.json(saved);
  } catch (error) {
    if (error instanceof QuestionExistsError) {
      return res.status(409).json({ error: 'Un extrait avec cet identifiant est déjà dans la banque.' });
    }
    if (error instanceof InvalidQuestionsDataError) {
      return res.status(400).json({ error: 'Erreurs de validation', details: [error.message] });
    }
    console.error('Corbeille : restauration impossible', error);
    res.status(500).json({ error: 'Impossible de restaurer cet extrait' });
  }
}

/** DELETE /api/trash/:id - suppression définitive */
export async function deleteTrashItem(req, res) {
  try {
    const removed = await removeFromTrash(String(req.params.id));
    if (!removed) return res.status(404).json({ error: GONE });
    res.status(204).end();
  } catch (error) {
    console.error('Corbeille : suppression impossible', error);
    res.status(500).json({ error: 'Impossible de supprimer cet extrait' });
  }
}
