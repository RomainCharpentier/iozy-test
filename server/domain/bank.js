/**
 * Domaine métier pur - Ce que le jeu lit dans la banque de questions.
 *
 * Le jeu n'a plus besoin de la banque entière côté client (F-02) : le serveur
 * tire lui-même les extraits d'une partie, et ne publie que ce qui ne trahit
 * aucune réponse (des nombres d'extraits par thème, et la liste triée des
 * réponses possibles pour l'autocomplétion). Aucune fonction ne mute ses entrées.
 */
import { balanceThemes, dedupeQuestions, shuffle } from './questionDraw.js';

/** Taille maximale du pool gardé pour une partie (même borne que le client autrefois). */
export const POOL_MAX = 500;

/** Les thèmes d'une question, en liste de chaînes non vides. */
export function categoriesOf(question) {
  const raw = Array.isArray(question?.category) ? question.category : [question?.category];
  return [...new Set(raw.filter(cat => typeof cat === 'string' && cat.trim() !== ''))];
}

/** Plafonds des sous-thèmes d'un extrait (« Années 80 », « Rock »). */
export const TAGS_MAX = 8;
export const TAG_MAX_LENGTH = 30;

/** Vrai pour une liste valide de sous-thèmes : textes non vides, sans « : », 8 au plus. */
export function isValidTags(tags) {
  return Array.isArray(tags) && tags.length <= TAGS_MAX
    && tags.every(tag => typeof tag === 'string' && tag.trim() !== '' && tag.length <= TAG_MAX_LENGTH && !tag.includes(':'));
}

/**
 * Les thèmes où se range une question pour le tirage et le résumé : ses thèmes, plus
 * un sous-thème `thème:étiquette` par étiquette (« chansons:Années 80 »).
 */
export function themesOf(question) {
  const cats = categoriesOf(question);
  const tags = isValidTags(question?.tags) ? question.tags : [];
  return [...cats, ...cats.flatMap(cat => tags.map(tag => `${cat}:${tag}`))];
}

/**
 * La clé d'une question hors de la banque (contrôle des liens, corbeille, statistiques) :
 * son id, sinon son mediaUrl (anciennes questions sans id). null si aucune.
 */
export function questionKey(question) {
  if (question?.id != null && question.id !== '') return String(question.id);
  if (typeof question?.mediaUrl === 'string' && question.mediaUrl !== '') return question.mediaUrl;
  return null;
}

/**
 * Toutes les questions jouables de la banque `{ thème: Question[] }` : sans doublon,
 * avec un thème, et dont le lien n'est pas mort (`deadKeys`, ensemble de clés venues
 * du contrôle des liens, A-08 ; facultatif).
 */
export function playableQuestions(questionsData, deadKeys = null) {
  const all = Object.values(questionsData || {}).flatMap(list => (Array.isArray(list) ? list : []));
  return dedupeQuestions(all).filter(
    question => categoriesOf(question).length > 0 && !(deadKeys && deadKeys.has(questionKey(question)))
  );
}

/** Les thèmes demandés, réduits aux chaînes non vides ; `null` si aucun. */
export function normalizeCategoryList(categories) {
  if (!Array.isArray(categories)) return null;
  const list = [...new Set(categories.filter(cat => typeof cat === 'string' && cat.trim() !== ''))];
  return list.length > 0 ? list : null;
}

/** Les questions d'au moins un des thèmes donnés. */
export function questionsForCategories(questions, categories) {
  const wanted = new Set(categories || []);
  return questions.filter(question => themesOf(question).some(cat => wanted.has(cat)));
}

/**
 * Résumé public de la banque : combien d'extraits en tout, par thème (sous-thèmes compris), et par
 * combinaison de thèmes (`groups`), ce qui suffit au client pour compter les
 * extraits distincts de n'importe quelle sélection sans voir une seule question.
 */
export function bankSummary(questions) {
  const byCategory = {};
  const groups = new Map();
  for (const question of questions) {
    const cats = themesOf(question).sort();
    for (const cat of cats) byCategory[cat] = (byCategory[cat] ?? 0) + 1;
    const key = cats.join('\u0000');
    const group = groups.get(key) ?? { categories: cats, count: 0 };
    group.count += 1;
    groups.set(key, group);
  }
  return { total: questions.length, categories: byCategory, groups: [...groups.values()] };
}

/**
 * Les réponses possibles des thèmes donnés, dédoublonnées et triées : l'ordre
 * ne dit pas quelle réponse va avec quel extrait.
 */
export function suggestionsFor(questions, categories) {
  const unique = new Set();
  for (const question of questionsForCategories(questions, categories)) {
    if (typeof question.answer === 'string' && question.answer.trim()) unique.add(question.answer.trim());
    // Les autres réponses acceptées entrent dans le dictionnaire (A-03)
    for (const alias of Array.isArray(question.aliases) ? question.aliases : []) {
      if (typeof alias === 'string' && alias.trim()) unique.add(alias.trim());
    }
  }
  return [...unique].sort((a, b) => a.localeCompare(b, 'fr'));
}

/**
 * Le pool d'une partie : les questions des thèmes choisis, avec le chrono du
 * salon. Le tirage lui-même (nombre, ordre, départs) reste dans game.js.
 */
export function buildPool(questions, categories, timeLimit) {
  return boundPool(questionsForCategories(questions, categories), timeLimit);
}

/** Mélangé et équilibré avant d'être borné : au-delà de POOL_MAX, un petit thème reste entier. */
export function boundPool(questions, timeLimit) {
  return balanceThemes(shuffle(questions))
    .slice(0, POOL_MAX)
    .map(question => (timeLimit ? { ...question, timeLimit } : { ...question }));
}
