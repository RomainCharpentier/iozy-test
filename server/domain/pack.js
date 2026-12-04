/**
 * Domaine métier pur - Les packs (N-01) : une sélection nommée d'extraits de la banque.
 *
 * Un pack ne contient que des identifiants : supprimer un pack ne touche aucun extrait,
 * et un extrait supprimé de la banque devient simplement « manquant ».
 * Aucune fonction ne mute ses entrées.
 */
import { boundPool, categoriesOf, questionKey } from './bank.js';

export const PACK_TONES = ['rose', 'violet', 'cyan', 'ambre', 'vert'];
export const DEFAULT_TONE = 'violet';
export const PACK_LIMITS = {
  NAME_MAX: 60,
  DESCRIPTION_MAX: 280,
  EMOJI_MAX: 8,
  QUESTIONS_MAX: 500,
  /** Packs choisis pour une partie */
  PER_GAME_MAX: 20,
  ID_MAX: 200
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Valide et normalise le contenu d'un pack (nom, description, couverture, extraits).
 * Renvoie `{ errors: string[], value }` ; `value` n'a de sens que sans erreur.
 */
export function validatePack(input) {
  const errors = [];
  if (!isPlainObject(input)) return { errors: ['Le corps de la requête doit être un pack'], value: null };

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 1 || name.length > PACK_LIMITS.NAME_MAX) {
    errors.push(`name est requis (1 à ${PACK_LIMITS.NAME_MAX} caractères)`);
  }

  let description = '';
  if (input.description !== undefined && input.description !== null) {
    if (typeof input.description !== 'string') {
      errors.push('description doit être un texte');
    } else {
      description = input.description.trim();
      if (description.length > PACK_LIMITS.DESCRIPTION_MAX) {
        errors.push(`description : ${PACK_LIMITS.DESCRIPTION_MAX} caractères au plus`);
      }
    }
  }

  const cover = { emoji: '', tone: DEFAULT_TONE };
  if (input.cover !== undefined && input.cover !== null) {
    if (!isPlainObject(input.cover)) {
      errors.push('cover doit être un objet { emoji, tone }');
    } else {
      const { emoji, tone } = input.cover;
      if (emoji !== undefined && emoji !== null) {
        if (typeof emoji !== 'string' || [...emoji].length > PACK_LIMITS.EMOJI_MAX) {
          errors.push(`cover.emoji : un texte de ${PACK_LIMITS.EMOJI_MAX} caractères au plus`);
        } else {
          cover.emoji = emoji;
        }
      }
      if (tone !== undefined && tone !== null) {
        if (!PACK_TONES.includes(tone)) errors.push(`cover.tone doit valoir ${PACK_TONES.join(', ')}`);
        else cover.tone = tone;
      }
    }
  }

  let questionIds = [];
  if (input.questionIds !== undefined && input.questionIds !== null) {
    const raw = input.questionIds;
    if (
      !Array.isArray(raw)
      || raw.length > PACK_LIMITS.QUESTIONS_MAX
      || !raw.every(id => typeof id === 'string' && id.trim() !== '')
    ) {
      errors.push(`questionIds : ${PACK_LIMITS.QUESTIONS_MAX} identifiants (textes non vides) au plus`);
    } else {
      questionIds = [...new Set(raw)];
    }
  }

  return { errors, value: { name, description, cover, questionIds } };
}

/** Identifiants de packs reçus d'un client : absents, ou ≤ 20 textes non vides. */
export function isValidPackIds(packIds) {
  return packIds === undefined
    || packIds === null
    || (Array.isArray(packIds)
      && packIds.length <= PACK_LIMITS.PER_GAME_MAX
      && packIds.every(id => typeof id === 'string' && id.trim() !== '' && id.length <= PACK_LIMITS.ID_MAX));
}

/** Liste d'identifiants de packs dédoublonnée (vide si absente). */
export function normalizePackIds(packIds) {
  return Array.isArray(packIds) ? [...new Set(packIds)] : [];
}

/**
 * Les questions désignées par une liste d'identifiants : par id ; un identifiant qui
 * n'est l'id d'aucune question vaut alias de mediaUrl (anciennes questions sans id).
 * Renvoie `{ questions, missing }`, dans l'ordre des identifiants, sans doublon.
 */
export function resolveQuestionIds(questions, questionIds) {
  const byId = new Map();
  const byUrl = new Map();
  for (const question of questions) {
    if (question?.id != null && question.id !== '' && !byId.has(String(question.id))) {
      byId.set(String(question.id), question);
    }
    if (typeof question?.mediaUrl === 'string') {
      if (!byUrl.has(question.mediaUrl)) byUrl.set(question.mediaUrl, []);
      byUrl.get(question.mediaUrl).push(question);
    }
  }
  const found = [];
  const seen = new Set();
  const missing = [];
  for (const id of questionIds || []) {
    const matches = byId.has(id) ? [byId.get(id)] : byUrl.get(id) ?? [];
    if (matches.length === 0) missing.push(id);
    for (const question of matches) {
      const key = questionKey(question);
      if (seen.has(key)) continue;
      seen.add(key);
      found.push(question);
    }
  }
  return { questions: found, missing };
}

/**
 * Ce que tout le monde peut lire d'un pack (`GET /api/packs`) : nombre d'extraits
 * jouables et leurs thèmes. Jamais une réponse ni un lien. `playable` = questions
 * jouables de la banque (liens morts déjà exclus).
 */
export function publicPack(pack, playable) {
  const { questions } = resolveQuestionIds(playable, pack.questionIds);
  const categories = [...new Set(questions.flatMap(categoriesOf))].sort((a, b) => a.localeCompare(b, 'fr'));
  return {
    id: pack.id,
    name: pack.name,
    description: pack.description ?? '',
    cover: pack.cover ?? { emoji: '', tone: DEFAULT_TONE },
    count: questions.length,
    categories,
    updatedAt: pack.updatedAt
  };
}

/** La liste publique, triée par nom (ordre français). */
export function publicPacks(packs, playable) {
  return packs
    .map(pack => publicPack(pack, playable))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

/**
 * Le pool d'une partie tirée de packs : les extraits jouables de l'union de leurs
 * `questionIds`, sans filtre de thème. Les packs inconnus sont ignorés.
 */
export function buildPackPool(playable, packs, packIds, timeLimit) {
  const wanted = new Set(packIds);
  const ids = packs.filter(pack => wanted.has(pack.id)).flatMap(pack => pack.questionIds || []);
  return boundPool(resolveQuestionIds(playable, [...new Set(ids)]).questions, timeLimit);
}

/** `[{ id, name }]` des packs choisis qui existent, dans l'ordre demandé. */
export function packLabels(packs, packIds) {
  const byId = new Map(packs.map(pack => [pack.id, pack]));
  return packIds.filter(id => byId.has(id)).map(id => ({ id, name: byId.get(id).name }));
}
