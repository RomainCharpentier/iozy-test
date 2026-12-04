/**
 * Les packs (N-01). `GET /api/packs` est public (nombres et thèmes, jamais une réponse
 * ni un lien) ; le reste est gardé par writeGuard.
 */
import {
  loadPacks,
  findPack,
  createPack,
  updatePack,
  deletePack,
  PackConflictError,
  PackNotFoundError
} from '../infrastructure/packRepository.js';
import { loadQuestions } from '../infrastructure/questionRepository.js';
import { loadDeadKeys } from '../infrastructure/linkCheckRepository.js';
import { playableQuestions } from '../domain/bank.js';
import { dedupeQuestions } from '../domain/questionDraw.js';
import { publicPacks, resolveQuestionIds, validatePack } from '../domain/pack.js';

const NOT_FOUND = 'Pack introuvable.';

function sendServerError(res, error, message) {
  console.error(message, error);
  res.status(500).json({ error: message });
}

/** GET /api/packs - la liste publique, triée par nom */
export async function listPacks(req, res) {
  try {
    const [packs, data, dead] = await Promise.all([loadPacks(), loadQuestions(), loadDeadKeys()]);
    res.json(publicPacks(packs, playableQuestions(data, dead)));
  } catch (error) {
    sendServerError(res, error, 'Packs illisibles pour le moment');
  }
}

/** GET /api/packs/:id - le pack, ses extraits complets dans l'ordre, et ceux qui manquent */
export async function getPack(req, res) {
  try {
    const pack = await findPack(String(req.params.id));
    if (!pack) return res.status(404).json({ error: NOT_FOUND });
    const data = await loadQuestions();
    const all = dedupeQuestions(Object.values(data).flatMap(list => (Array.isArray(list) ? list : [])));
    const { questions, missing } = resolveQuestionIds(all, pack.questionIds);
    res.json({ ...pack, questions, missing });
  } catch (error) {
    sendServerError(res, error, 'Pack illisible pour le moment');
  }
}

/** POST /api/packs - crée un pack */
export async function createPackHandler(req, res) {
  const { errors, value } = validatePack(req.body);
  if (errors.length > 0) return res.status(400).json({ error: 'Erreurs de validation', details: errors });
  try {
    res.status(201).json(await createPack(value));
  } catch (error) {
    sendServerError(res, error, 'Impossible de créer le pack');
  }
}

/** PUT /api/packs/:id - remplace le pack ; 409 s'il a changé depuis la lecture (`updatedAt`) */
export async function updatePackHandler(req, res) {
  const { errors, value } = validatePack(req.body);
  if (errors.length > 0) return res.status(400).json({ error: 'Erreurs de validation', details: errors });
  try {
    res.json(await updatePack(String(req.params.id), value, req.body.updatedAt));
  } catch (error) {
    if (error instanceof PackNotFoundError) return res.status(404).json({ error: NOT_FOUND });
    if (error instanceof PackConflictError) {
      return res.status(409).json({ error: 'Ce pack a été modifié ailleurs entre-temps.', current: error.current });
    }
    sendServerError(res, error, 'Impossible de modifier le pack');
  }
}

/** DELETE /api/packs/:id - supprime le pack, aucun extrait n'est touché */
export async function deletePackHandler(req, res) {
  try {
    const removed = await deletePack(String(req.params.id));
    if (!removed) return res.status(404).json({ error: NOT_FOUND });
    res.status(204).end();
  } catch (error) {
    sendServerError(res, error, 'Impossible de supprimer le pack');
  }
}
