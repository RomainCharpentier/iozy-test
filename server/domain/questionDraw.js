/**
 * Domaine métier pur - Tirage aléatoire des questions d'une partie
 * Aucune dépendance externe. Aucune fonction ne mute ses entrées.
 */

import { kindOfCategory } from './answerDictionary.js';
import { normalizeAnswer } from './answerUtils.js';

// Nombre maximal de mélanges tentés pour obtenir un ordre différent du précédent
const MAX_RESHUFFLE_ATTEMPTS = 20;

/**
 * Clé d'identité d'une question (A-09.2) : son id s'il existe, sinon son mediaUrl
 * (anciennes questions). Deux plages d'une même vidéo ont des ids différents et restent
 * deux questions ; une question rangée dans plusieurs thèmes garde le même id et ne
 * sort qu'une fois.
 */
function questionKeys(question) {
  if (question && question.id != null && question.id !== '') return [`id:${question.id}`];
  if (question && typeof question.mediaUrl === 'string' && question.mediaUrl !== '') {
    return [`url:${question.mediaUrl}`];
  }
  return [];
}

/**
 * Mélange de Fisher-Yates : renvoie une nouvelle liste, l'entrée n'est pas modifiée.
 * `random` doit renvoyer un nombre dans [0, 1) (injectable pour les tests).
 */
export function shuffle(items, random = Math.random) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Retire les doublons (même id, ou même mediaUrl sans id), en gardant la première occurrence.
 * Les entrées qui ne sont pas des objets sont ignorées.
 */
export function dedupeQuestions(questions) {
  const seen = new Set();
  const unique = [];
  for (const question of questions || []) {
    if (typeof question !== 'object' || question === null) continue;
    const keys = questionKeys(question);
    if (keys.some(key => seen.has(key))) continue;
    keys.forEach(key => seen.add(key));
    unique.push(question);
  }
  return unique;
}

/** Le thème d'un extrait pour l'équilibre : openings, endings et OST d'animes n'en font qu'un */
function themeOf(question) {
  const theme = [question.category].flat()[0];
  return kindOfCategory(theme) === 'anime' ? 'animes' : theme;
}

/**
 * Range des questions à tour de rôle entre les thèmes : le premier de chacun, puis le deuxième…
 * Dans un thème, l'ordre reçu est gardé. `drawn` (thème → nombre déjà rangé) enchaîne les listes.
 */
export function balanceThemes(questions, random = Math.random, drawn = new Map()) {
  return questions
    .map(question => {
      const theme = themeOf(question);
      const turn = drawn.get(theme) ?? 0;
      drawn.set(theme, turn + 1);
      return { question, turn, tie: random() };
    })
    .sort((a, b) => a.turn - b.turn || a.tie - b.tie)
    .map(({ question }) => question);
}

function sameOrder(a, b) {
  if (a.length !== b.length) return false;
  return a.every((question, index) => {
    if (question === b[index]) return true;
    const keysB = new Set(questionKeys(b[index]));
    return questionKeys(question).some(key => keysB.has(key));
  });
}

/**
 * Tire `count` questions au hasard dans `pool`, dans un ordre aléatoire.
 *
 * - Le pool est dédupliqué (une question ne sort jamais deux fois dans une partie).
 * - `count` est borné à [1, taille du pool] ; absent ou invalide → tout le pool.
 * - `previous` (questions de la partie précédente) : on évite autant que possible
 *   de les reprendre. S'il faut en réutiliser (pool trop petit), on complète avec
 *   elles, et si la sélection est identique on garantit au moins un nouvel ordre.
 * - `avoid` (parties plus anciennes de la soirée, la plus ancienne d'abord) : évitées comme
 *   `previous` ; s'il faut resservir, les extraits joués il y a le plus longtemps d'abord.
 * - Une même réponse (deux openings de « Naruto ») ne sort deux fois que faute d'autres
 *   questions non jouées, à rang de `priority` égal.
 * - Parts égales entre les thèmes (`balanceThemes`), quelle que soit leur taille dans la banque ;
 *   un thème épuisé laisse sa place aux autres.
 * - `priority(question)` (facultatif, D-02) : rang de tirage, le plus petit d'abord
 *   (difficulté demandée, puis extraits pas encore classés, puis les autres). À rang égal,
 *   les questions non jouées passent d'abord. Sans `priority`, tirage inchangé.
 */
export function drawQuestions(pool, count, { previous = [], avoid = [], random = Math.random, priority = null } = {}) {
  const unique = dedupeQuestions(pool);
  if (unique.length === 0) return [];

  const requested = typeof count === 'number' && Number.isFinite(count)
    ? Math.round(count)
    : unique.length;
  const size = Math.min(unique.length, Math.max(1, requested));

  // Âge de chaque extrait déjà joué : numéro de la dernière partie où il est sorti
  const games = [...(avoid || []), previous || []];
  const playedIn = new Map();
  games.forEach((game, age) => (game || []).flatMap(questionKeys).forEach(key => playedIn.set(key, age)));
  const ageOf = question => Math.max(-1, ...questionKeys(question).map(key => playedIn.get(key) ?? -1));
  const fresh = unique.filter(question => ageOf(question) < 0);
  const reused = unique.filter(question => ageOf(question) >= 0);
  // Les réponses pas encore sorties d'abord, les répétitions ensuite ; chaque liste équilibrée
  const answers = new Set();
  const drawn = new Map();
  const newAnswersFirst = questions => {
    const repeated = [];
    const first = questions.filter(question => {
      const answer = normalizeAnswer(question.answer);
      if (answer && answers.has(answer)) return repeated.push(question), false;
      answers.add(answer);
      return true;
    });
    return [first, repeated].flatMap(list => balanceThemes(list, random, drawn));
  };
  // Mélangés, puis les plus anciens d'abord (tri stable : le reste de l'ordre tient à âge égal)
  const oldestFirst = questions =>
    newAnswersFirst(shuffle(questions, random)).sort((a, b) => ageOf(a) - ageOf(b));

  // Priorité aux questions non jouées, complétées si besoin par les plus anciennes ;
  // avec `priority`, rang par rang
  const ranks = priority ? [...new Set(unique.map(priority))].sort((a, b) => a - b) : [null];
  const ordered = ranks.flatMap(rank => {
    const inRank = question => rank === null || priority(question) === rank;
    return [
      ...newAnswersFirst(shuffle(fresh.filter(inRank), random)),
      ...oldestFirst(reused.filter(inRank)),
    ];
  });
  const selection = ordered.slice(0, size);

  // Mélange final : les questions déjà jouées ne restent pas groupées en fin de partie
  let result = shuffle(selection, random);

  // Même sélection que la partie précédente : au minimum un ordre différent
  const prev = previous || [];
  for (let attempt = 0; result.length > 1 && attempt < MAX_RESHUFFLE_ATTEMPTS && sameOrder(result, prev); attempt++) {
    result = shuffle(selection, random);
  }
  if (result.length > 1 && sameOrder(result, prev)) {
    // Filet de sécurité (aléa dégénéré) : rotation d'un cran
    result = [...result.slice(1), result[0]];
  }

  return result;
}
