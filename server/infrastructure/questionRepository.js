/**
 * Repository pour la gestion des questions (persistance fichier)
 *
 * Garanties contre la perte de données :
 * - un fichier JSON illisible/corrompu lève une erreur au lieu d'être traité comme vide,
 *   ce qui empêche toute écriture ultérieure de l'écraser ;
 * - l'écriture est atomique (fichier temporaire puis rename) ;
 * - les opérations lecture-modification-écriture sont sérialisées.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { store } from './storage.js';
import { isValidDuration, isValidEndTime, isValidStartTime, rangesOverlap, sameMedia, START_TIME_MAX } from '../domain/questionMedia.js';
import { FIELDS_MAX, FIELD_KEY_RE, FIELD_VALUE_MAX } from '../domain/questionFields.js';
import { ALIASES_MAX, ALIAS_MAX_LENGTH, isValidAliases } from '../domain/questionAliases.js';
import { mergeBanks } from '../domain/bankMerge.js';
import { shareWork, unifyWorks } from '../domain/works.js';
import { TAGS_MAX, TAG_MAX_LENGTH, isValidTags } from '../domain/bank.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_QUESTIONS_FILE = path.join(__dirname, '../../data/questions.json');

/**
 * Chemin du fichier de questions (surchargeable via QUESTIONS_FILE, utile pour les tests)
 */
export function getQuestionsFile() {
  return process.env.QUESTIONS_FILE || DEFAULT_QUESTIONS_FILE;
}

/**
 * Erreur levée quand le fichier de questions existe mais ne peut pas être interprété
 */
export class CorruptedQuestionsFileError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'CorruptedQuestionsFileError';
  }
}

/**
 * Erreur levée quand les données fournies sont invalides
 */
export class InvalidQuestionsDataError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InvalidQuestionsDataError';
  }
}

/**
 * Erreur levée quand la question à modifier n'existe pas (ou plus) dans le fichier
 */
export class QuestionNotFoundError extends Error {
  constructor(questionId) {
    super(`Question introuvable : ${questionId}`);
    this.name = 'QuestionNotFoundError';
  }
}

/**
 * Erreur levée quand la question a été modifiée ailleurs depuis que le client l'a lue
 * (A-09) : son `updatedAt` ne correspond plus. `current` est la version enregistrée.
 */
export class QuestionConflictError extends Error {
  constructor(questionId, current) {
    super(`Question modifiée ailleurs : ${questionId}`);
    this.name = 'QuestionConflictError';
    this.current = current;
  }
}

/** Un nouvel extrait qui reprend une vidéo déjà dans la banque, sur une plage qui chevauche */
export class DuplicateQuestionError extends Error {
  constructor(existing, category) {
    super(`Déjà dans la banque : « ${existing.answer} » (${category}).`);
    this.name = 'DuplicateQuestionError';
    this.existing = existing;
  }
}

/** La version d'une question : posée à chaque écriture, comparée à chaque modification. */
function stamp(question) {
  return { ...question, updatedAt: new Date().toISOString() };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Vérifie que la structure correspond à { [categorie]: Question[] }
 */
function assertValidQuestionsData(questionsData) {
  if (!isPlainObject(questionsData)) {
    throw new InvalidQuestionsDataError('Les questions doivent être un objet { categorie: Question[] }');
  }
  for (const [category, questions] of Object.entries(questionsData)) {
    if (!Array.isArray(questions) || !questions.every(isPlainObject)) {
      throw new InvalidQuestionsDataError(`La catégorie "${category}" doit contenir un tableau de questions`);
    }
  }
}

/**
 * Vérifie le champ optionnel startTime d'une question (point de départ en secondes).
 * Contrôlé à l'écriture seulement : une valeur invalide déjà présente dans le fichier
 * ne le rend pas « corrompu ».
 */
function assertValidStartTime(question) {
  if (question.startTime !== undefined && !isValidStartTime(question.startTime)) {
    throw new InvalidQuestionsDataError(
      `startTime doit être un entier entre 0 et ${START_TIME_MAX} (secondes)`
    );
  }
  // Durée du média (remplie par l'éditeur) : sert au tirage du départ aléatoire
  if (question.duration !== undefined && !isValidDuration(question.duration)) {
    throw new InvalidQuestionsDataError(
      `duration doit être un nombre de secondes entre 0 et ${START_TIME_MAX}`
    );
  }
  // Champs structurés (artiste, année…) : clés et valeurs bornées, `guess` ⊂ `fields`
  if (question.fields !== undefined || question.guess !== undefined) {
    const fields = question.fields;
    const valid =
      isPlainObject(fields)
      && Object.keys(fields).length <= FIELDS_MAX
      && Object.entries(fields).every(
        ([key, value]) =>
          FIELD_KEY_RE.test(key) && typeof value === 'string' && value.length <= FIELD_VALUE_MAX
      )
      && (question.guess === undefined
        || (Array.isArray(question.guess) && question.guess.every(key => Object.hasOwn(fields ?? {}, key))));
    if (!valid) {
      throw new InvalidQuestionsDataError(
        `fields doit être un objet de ${FIELDS_MAX} textes au plus (${FIELD_VALUE_MAX} caractères), et guess une liste de ses clés`
      );
    }
  }
  // Autres réponses acceptées (A-02)
  if (question.aliases !== undefined && !isValidAliases(question.aliases)) {
    throw new InvalidQuestionsDataError(
      `aliases doit être une liste de ${ALIASES_MAX} textes au plus (${ALIAS_MAX_LENGTH} caractères)`
    );
  }
  // Sous-thèmes (époque, style) : la partie peut se restreindre à l'un d'eux
  if (question.tags !== undefined && !isValidTags(question.tags)) {
    throw new InvalidQuestionsDataError(`tags doit être une liste de ${TAGS_MAX} textes au plus (${TAG_MAX_LENGTH} caractères, sans « : »)`);
  }
  // Niveau sonore mesuré par YouTube (dB) : sert à égaliser le volume des extraits
  if (question.loudness !== undefined && !(Number.isFinite(question.loudness) && Math.abs(question.loudness) <= 60)) {
    throw new InvalidQuestionsDataError('loudness doit être un nombre de décibels entre -60 et 60');
  }
  // Volume choisi dans l'éditeur (%), à la place de celui de la mesure
  if (question.volume !== undefined && !(Number.isInteger(question.volume) && question.volume >= 1 && question.volume <= 100)) {
    throw new InvalidQuestionsDataError('volume doit être un entier entre 1 et 100');
  }
  // Image fixe (pochette, paroles) : jamais de manche à l'image
  if (question.still !== undefined && typeof question.still !== 'boolean') {
    throw new InvalidQuestionsDataError('still doit être vrai ou faux');
  }
  // Validé par un éditeur : plus d'« Erreur possible »
  if (question.checked !== undefined && typeof question.checked !== 'boolean') {
    throw new InvalidQuestionsDataError('checked doit être vrai ou faux');
  }
  // Fin de l'extrait (choisie dans l'éditeur) : après le début, dans les mêmes bornes
  if (question.endTime !== undefined && !isValidEndTime(question.endTime, question.startTime)) {
    throw new InvalidQuestionsDataError(
      `endTime doit être un entier de secondes après startTime, jusqu'à ${START_TIME_MAX}`
    );
  }
}

/**
 * Normalise la catégorie d'une question en tableau de chaînes non vides
 */
function toCategoryList(category) {
  const list = Array.isArray(category) ? category : [category];
  if (list.length === 0 || !list.every(cat => typeof cat === 'string' && cat.trim() !== '')) {
    throw new InvalidQuestionsDataError('category doit être une chaîne ou un tableau de chaînes non vides');
  }
  return [...new Set(list)];
}

// File d'attente pour sérialiser les opérations lecture-modification-écriture
let writeQueue = Promise.resolve();

function withWriteLock(task) {
  const run = writeQueue.then(task, task);
  // Ne pas bloquer la file si une opération échoue
  writeQueue = run.catch(() => {});
  return run;
}

/**
 * Charge les questions depuis le fichier.
 * Retourne {} uniquement si le fichier n'existe pas ; lève une erreur s'il est corrompu.
 * `recent` : lue il y a une minute au plus (storage.js), pour jouer ; jamais avant de modifier.
 */
export async function loadQuestions({ recent = false } = {}) {
  const file = getQuestionsFile();
  if (!recent) return parseQuestions(await store.read(file));
  const raw = await store.readRecent(file);
  if (raw === null) return {};
  if (!lastPlayed?.raw.equals(raw)) lastPlayed = { raw, data: parseQuestions(raw) };
  return lastPlayed.data;
}

/** La banque lue pour jouer : analysée une fois par version (près d'1 Mo), jamais modifiée */
let lastPlayed = null;

function parseQuestions(raw) {
  // Fichier absent : structure vide
  if (raw === null) return {};

  let data;
  try {
    data = JSON.parse(raw.toString('utf-8'));
  } catch (error) {
    throw new CorruptedQuestionsFileError(
      `Fichier de questions corrompu : JSON invalide. Aucune écriture ne sera effectuée.`,
      { cause: error }
    );
  }

  try {
    assertValidQuestionsData(data);
  } catch (error) {
    throw new CorruptedQuestionsFileError(
      `Fichier de questions corrompu : ${error.message}. Aucune écriture ne sera effectuée.`,
      { cause: error }
    );
  }
  return data;
}

/**
 * Écrit le fichier de manière atomique (storage.js), après avoir donné un id
 * aux questions qui n'en ont pas
 */
async function writeQuestionsFile(questionsData) {
  // Toute question écrite a un identifiant (A-09.2)
  assignMissingIds(questionsData);
  const file = getQuestionsFile();
  // Première modification en ligne : retenir la banque livrée dont elle part
  if (store.readSaved && (await store.readSaved(file)) === null) {
    const shipped = await store.readShipped(file);
    if (shipped !== null) await store.write(shippedCopyFile(), shipped);
  }
  await store.write(file, JSON.stringify(questionsData, null, 2));
}

/** La dernière banque livrée déjà fusionnée : dans Redis seulement */
function shippedCopyFile() {
  return path.join(path.dirname(getQuestionsFile()), 'questions.shipped.json');
}

/**
 * Au démarrage : apporte à la banque modifiée en ligne (Redis) ce que le dépôt a changé
 * depuis la dernière fusion (`domain/bankMerge.js`). Rien à faire sur disque, ni tant que
 * personne n'a modifié la banque en ligne. La banque est écrite avant la copie : une panne
 * entre les deux se rattrape au démarrage suivant.
 */
export async function syncShippedQuestions() {
  if (!store.readSaved) return;
  await withWriteLock(async () => {
    const file = getQuestionsFile();
    const rawSaved = await store.readSaved(file);
    const rawShipped = await store.readShipped(file);
    if (rawSaved === null || rawShipped === null) return;
    const rawBase = await store.readSaved(shippedCopyFile());
    if (rawBase?.equals(rawShipped)) return;
    const saved = parseQuestions(rawSaved);
    const merged = unifyWorks(mergeBanks({ base: parseQuestions(rawBase), shipped: parseQuestions(rawShipped), saved }));
    if (!isDeepStrictEqual(merged, saved)) await writeQuestionsFile(merged);
    await store.write(shippedCopyFile(), rawShipped);
  });
}

/**
 * Remplace toutes les questions.
 * Refuse d'écrire si les données sont invalides ou si le fichier actuel est corrompu.
 */
export async function saveQuestions(questionsData) {
  assertValidQuestionsData(questionsData);
  Object.values(questionsData).forEach(questions => questions.forEach(assertValidStartTime));
  return withWriteLock(async () => {
    // Vérifie que le fichier existant est lisible avant de l'écraser
    await loadQuestions();
    await writeQuestionsFile(questionsData);
    return true;
  });
}

/**
 * Erreur levée quand on restaure une question dont l'identifiant est déjà dans la banque
 */
export class QuestionExistsError extends Error {
  constructor(questionId) {
    super(`Une question porte déjà cet identifiant : ${questionId}`);
    this.name = 'QuestionExistsError';
  }
}

function hasId(question) {
  return question?.id != null && question.id !== '';
}

/** La plage d'un extrait : même vidéo, même début, même fin = même question (A-09.2). */
function rangeKey(question) {
  return `${question?.mediaUrl ?? ''}\u0000${question?.startTime ?? ''}\u0000${question?.endTime ?? ''}`;
}

/**
 * Donne un identifiant aux questions qui n'en ont pas (anciens fichiers), en mémoire :
 * le même dans toutes leurs catégories (même plage = même question). Appelée à chaque
 * écriture ; aucune migration au démarrage.
 */
function assignMissingIds(questionsData) {
  const idsByRange = new Map();
  for (const list of Object.values(questionsData)) {
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i++) {
      const question = list[i];
      if (hasId(question)) continue;
      const key = rangeKey(question);
      if (!idsByRange.has(key)) idsByRange.set(key, randomUUID());
      list[i] = { ...question, id: idsByRange.get(key) };
    }
  }
  return questionsData;
}

/**
 * Le prédicat qui reconnaît une question à partir d'un identifiant donné par le client :
 * par id si une question porte cet id ; sinon le mediaUrl reste un alias (anciennes
 * questions sans id). null si rien ne correspond.
 */
function matcherFor(questionsData, questionId) {
  const all = Object.values(questionsData).flatMap(list => (Array.isArray(list) ? list : []));
  if (all.some(q => q.id === questionId)) return q => q.id === questionId;
  const byUrl = all.find(q => q.mediaUrl === questionId);
  if (!byUrl) return null;
  // Alias : on vise la première question de cette vidéo (pas toutes ses plages)
  if (hasId(byUrl)) return q => q.id === byUrl.id;
  const key = rangeKey(byUrl);
  return q => !hasId(q) && rangeKey(q) === key;
}

/**
 * Range une question (qui a un id) dans chacune de ses catégories (en mémoire) : remplace
 * celle qui a le même id, sinon l'ajoute. Crée les catégories absentes.
 */
function putQuestion(questionsData, question, categories) {
  for (const category of categories) {
    if (!Array.isArray(questionsData[category])) {
      questionsData[category] = [];
    }
    const list = questionsData[category];
    const existingIndex = list.findIndex(q => q.id === question.id);

    if (existingIndex >= 0) {
      list[existingIndex] = question;
    } else {
      list.push(question);
    }
  }
}

/**
 * Range une question et reporte ses titres et son indice sur les autres sons de son œuvre
 * (`domain/works.js`), en mémoire. Rend la version rangée, avec `siblings` : les autres sons
 * changés, que l'éditeur doit relire (leur version change aussi).
 */
function putInWork(questionsData, question, categories, current) {
  const { question: own, siblings } = shareWork(questionsData, question, current);
  const saved = stamp(own);
  putQuestion(questionsData, saved, categories);
  const stamped = new Map(siblings.map(sibling => [sibling.id, stamp(sibling)]));
  for (const [category, list] of Object.entries(questionsData)) {
    if (stamped.size > 0) questionsData[category] = list.map(q => stamped.get(q.id) ?? q);
  }
  return { ...saved, ...(stamped.size > 0 ? { siblings: [...stamped.values()] } : {}) };
}

/**
 * Retire les questions reconnues par `matches` des catégories données, en mémoire.
 * Retourne la liste des catégories d'où une occurrence a été retirée.
 */
function removeMatching(questionsData, matches, categories) {
  const removedFrom = [];
  for (const cat of categories) {
    const list = questionsData[cat];
    if (!Array.isArray(list)) continue;
    const filtered = list.filter(q => !matches(q));
    if (filtered.length !== list.length) {
      questionsData[cat] = filtered;
      removedFrom.push(cat);
    }
  }
  return removedFrom;
}

/**
 * Ajoute (ou met à jour) une question dans chacune de ses catégories.
 * Sans id, elle en reçoit un, sauf si une question de même plage (mediaUrl, startTime,
 * endTime) existe : elle la remplace et garde son id. Plusieurs plages d'une même vidéo
 * sont donc des questions distinctes. Crée les catégories absentes du fichier.
 */
export async function addQuestion(question) {
  const categories = toCategoryList(question.category);
  assertValidStartTime(question);

  return withWriteLock(async () => {
    const questionsData = assignMissingIds(await loadQuestions());
    let id = hasId(question) ? question.id : null;
    if (id === null) {
      // Un nouvel extrait ne reprend jamais une vidéo déjà là sur une plage qui chevauche :
      // refusé plutôt qu'ajouté en double ou écrasant l'ancien. Deux plages distinctes
      // d'une même vidéo restent deux extraits (A-09.2).
      for (const [category, list] of Object.entries(questionsData)) {
        const existing = Array.isArray(list) ? list.find(q => sameMedia(q, question) && rangesOverlap(q, question)) : null;
        if (existing) throw new DuplicateQuestionError(existing, category);
      }
      id = randomUUID();
    }
    const saved = putInWork(questionsData, { ...question, id }, categories);
    await writeQuestionsFile(questionsData);
    return saved;
  });
}

/** La version enregistrée d'une question (par id, ou mediaUrl pour une ancienne), ou null. */
function findQuestion(questionsData, questionId) {
  const matches = matcherFor(questionsData, questionId);
  if (!matches) return null;
  for (const list of Object.values(questionsData)) {
    const found = Array.isArray(list) ? list.find(matches) : null;
    if (found) return found;
  }
  return null;
}

/**
 * Remplace une question existante par sa nouvelle version, en une seule écriture :
 * retirée de toutes ses catégories puis rangée dans les nouvelles. Rien n'est écrit si
 * la question n'existe pas (QuestionNotFoundError) ou si la nouvelle version est invalide,
 * donc une modification ne peut jamais perdre la question. Sans id, la nouvelle version
 * garde celui de la question remplacée.
 */
export async function replaceQuestion(questionId, question) {
  const categories = toCategoryList(question.category);
  assertValidStartTime(question);

  return withWriteLock(async () => {
    const questionsData = await loadQuestions();
    const current = findQuestion(questionsData, questionId);
    if (!current) throw new QuestionNotFoundError(questionId);
    // Refus d'écraser une version plus récente (A-09) : le client renvoie la version
    // qu'il a lue. Une question jamais versionnée (ancien fichier) passe une fois.
    if (current.updatedAt && question.updatedAt !== current.updatedAt) {
      throw new QuestionConflictError(questionId, current);
    }
    assignMissingIds(questionsData);
    const currentId = findQuestion(questionsData, questionId).id;
    removeMatching(questionsData, q => q.id === currentId, Object.keys(questionsData));
    const next = { ...question, id: hasId(question) ? question.id : currentId };
    const saved = putInWork(questionsData, next, categories, current);
    await writeQuestionsFile(questionsData);
    return saved;
  });
}

/**
 * Supprime une question.
 * Si category est fourni, supprime seulement de cette catégorie,
 * sinon supprime la question de toutes les catégories.
 * Retourne true si au moins une occurrence a été supprimée.
 */
export async function deleteQuestion(questionId, category) {
  return withWriteLock(async () => {
    const questionsData = await loadQuestions();
    const matches = matcherFor(questionsData, questionId);
    if (!matches) return false;
    const targetCategories = category
      ? (Array.isArray(category) ? category : [category])
      : Object.keys(questionsData);
    const removed = removeMatching(questionsData, matches, targetCategories).length > 0;

    if (removed) {
      await writeQuestionsFile(assignMissingIds(questionsData));
    }
    return removed;
  });
}

/**
 * Retire une question de tous ses thèmes (A-09.3, corbeille) et la rend, avec
 * `category` = l'union de ses thèmes ; null si elle n'existe pas. `beforeWrite(question)`
 * est attendu avant l'écriture de la banque : la corbeille est écrite d'abord, une
 * suppression ne peut donc pas perdre la question. Si l'écriture de la banque échoue,
 * `onWriteError(question)` est appelé (retirer l'entrée de la corbeille).
 */
export async function takeQuestion(questionId, { beforeWrite = async () => {}, onWriteError = async () => {} } = {}) {
  return withWriteLock(async () => {
    const questionsData = assignMissingIds(await loadQuestions());
    const found = findQuestion(questionsData, questionId);
    if (!found) return null;
    const removedFrom = removeMatching(questionsData, q => q.id === found.id, Object.keys(questionsData));
    const taken = { ...found, category: removedFrom };
    await beforeWrite(taken);
    try {
      await writeQuestionsFile(questionsData);
    } catch (error) {
      await onWriteError(taken).catch(() => {});
      throw error;
    }
    return taken;
  });
}

/**
 * Vide un thème, en une seule écriture : ses extraits sortent de la banque, sauf ceux d'un autre
 * thème, qui n'y perdent que celui-ci. `beforeWrite(questions)` (la corbeille) est attendu avant
 * l'écriture : si elle échoue, les extraits sont aux deux endroits, jamais perdus.
 */
export async function takeCategory(category, beforeWrite) {
  return withWriteLock(async () => {
    const { [category]: inside = [], ...rest } = assignMissingIds(await loadQuestions());
    const themesOfId = id => Object.keys(rest).filter(theme => rest[theme].some(q => q.id === id));
    const taken = [];
    for (const question of inside) {
      const themes = themesOfId(question.id);
      if (themes.length === 0) taken.push({ ...question, category: [category] });
      else putQuestion(rest, stamp({ ...question, category: themes }), themes);
    }
    if (taken.length > 0) await beforeWrite(taken);
    if (inside.length > 0) await writeQuestionsFile(rest);
  });
}

/**
 * Remet une question (sortie de la corbeille) dans ses thèmes, sans changer son id.
 * QuestionExistsError si une question de même id est déjà dans la banque.
 */
export async function restoreQuestion(question) {
  const categories = toCategoryList(question.category);
  assertValidStartTime(question);

  return withWriteLock(async () => {
    const questionsData = assignMissingIds(await loadQuestions());
    const id = hasId(question) ? question.id : null;
    const all = Object.values(questionsData).flatMap(list => (Array.isArray(list) ? list : []));
    // Ancienne entrée sans id (gardée par son mediaUrl) : même plage = déjà là
    if (all.some(q => (id !== null ? q.id === id : rangeKey(q) === rangeKey(question)))) {
      throw new QuestionExistsError(id ?? question.mediaUrl);
    }
    const saved = putInWork(questionsData, { ...question, id: id ?? randomUUID() }, categories);
    await writeQuestionsFile(questionsData);
    return saved;
  });
}
