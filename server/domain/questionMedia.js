/**
 * Domaine métier pur - Paramètres de lecture du média d'une question
 */
import { extractYouTubeId } from './linkCheck.js';

// Borne haute du point de départ d'un extrait (24 h), alignée sur le client (src/utils/timecode.ts)
export const START_TIME_MAX = 86400;

/**
 * Point de départ valide : entier ≥ 0 et ≤ START_TIME_MAX (en secondes)
 */
export function isValidStartTime(value) {
  return Number.isInteger(value) && value >= 0 && value <= START_TIME_MAX;
}

/**
 * Retourne une copie de la question dont le `startTime` est garanti valide :
 * conservé s'il est valide, retiré s'il est invalide (le client démarrera alors à 0
 * ou au `t=` de l'URL). La question d'origine n'est pas modifiée.
 */
export function sanitizeQuestionStartTime(question) {
  if (question === null || typeof question !== 'object' || !('startTime' in question)) {
    return question;
  }
  if (isValidStartTime(question.startTime)) return question;
  const { startTime: _invalidStartTime, ...rest } = question;
  return rest;
}

/**
 * Durée du média (secondes) valide : nombre > 0 et ≤ START_TIME_MAX
 */
export function isValidDuration(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= START_TIME_MAX;
}

/**
 * Copie de la question sans `duration` invalide (le client se rabat alors sur la durée
 * lue par le lecteur)
 */
export function sanitizeQuestionDuration(question) {
  if (question === null || typeof question !== 'object' || !('duration' in question)) {
    return question;
  }
  if (isValidDuration(question.duration)) return question;
  const { duration: _invalidDuration, ...rest } = question;
  return rest;
}

/**
 * Fin de l'extrait (secondes) valide : un point de l'extrait comme `startTime`, après
 * le début de l'extrait s'il y en a un. Les départs sont tirés entre le début et
 * « fin − chrono » : la manche ne joue jamais au-delà.
 */
export function isValidEndTime(endTime, startTime) {
  if (!isValidStartTime(endTime) || endTime <= 0) return false;
  return !isValidStartTime(startTime) || endTime > startTime;
}

/** Copie de la question sans `endTime` invalide (l'extrait va alors jusqu'au bout du média) */
export function sanitizeQuestionEndTime(question) {
  if (question === null || typeof question !== 'object' || !('endTime' in question)) {
    return question;
  }
  if (isValidEndTime(question.endTime, question.startTime)) return question;
  const { endTime: _invalidEndTime, ...rest } = question;
  return rest;
}

/**
 * Applique sanitizeQuestionStartTime (et la validation de `duration` et `endTime`) à une
 * liste de questions
 */
export function sanitizeQuestionsStartTime(questions) {
  return Array.isArray(questions)
    ? questions.map((question) =>
      sanitizeQuestionEndTime(sanitizeQuestionDuration(sanitizeQuestionStartTime(question))))
    : questions;
}

/**
 * Durée d'une vidéo (secondes) lue dans le HTML de sa page YouTube (`"lengthSeconds":"213"`).
 * Retourne null si absente (vidéo inexistante, privée, page inattendue).
 */
export function parseYouTubeLengthSeconds(html) {
  if (typeof html !== 'string') return null;
  const match = html.match(/"lengthSeconds":"(\d+)"/);
  if (!match) return null;
  const seconds = Number(match[1]);
  return isValidDuration(seconds) ? seconds : null;
}

/** Année de mise en ligne, lue dans la même page, ou null */
export function parseYouTubeYear(html) {
  const match = typeof html === 'string' && html.match(/"publishDate":"(\d{4})-/);
  return match ? Number(match[1]) : null;
}

/** Une durée de l'API YouTube (« PT3M48S ») en secondes, ou null */
export function parseIsoDuration(text) {
  const match = typeof text === 'string' && text.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  const [days, hours, minutes, seconds] = match.slice(1).map(part => Number(part ?? 0));
  const total = ((days * 24 + hours) * 60 + minutes) * 60 + seconds;
  return isValidDuration(total) ? total : null;
}

/** Niveau sonore (dB, au dixième) lu dans la même page (`"loudnessDb":1.23`), ou null */
export function parseYouTubeLoudness(html) {
  const match = typeof html === 'string' && html.match(/"loudnessDb":(-?[\d.]+)/);
  return match ? Math.round(Number(match[1]) * 10) / 10 : null;
}

/**
 * Départ aléatoire de l'extrait : le serveur ne connaît pas la durée des vidéos, il tire
 * donc une fraction dans [0, 1) par question et par partie. Chaque client la convertit en
 * secondes une fois la durée connue (startTime ≤ départ ≤ durée − chrono, voir
 * src/utils/timecode.ts) : même vidéo, même durée → même passage pour tous les joueurs.
 * Retourne des copies ; une fraction reçue du client est remplacée.
 */
export function withStartFractions(questions, random = Math.random) {
  if (!Array.isArray(questions)) return questions;
  return questions.map((question) => {
    if (question === null || typeof question !== 'object') return question;
    const fraction = Math.min(0.9999, Math.max(0, Math.floor(random() * 10000) / 10000));
    return { ...question, startFraction: fraction };
  });
}

/** Même vidéo, quelle que soit la forme du lien (watch?v=, youtu.be, &t=…) */
export function sameMedia(a, b) {
  const idA = extractYouTubeId(a.mediaUrl);
  return idA ? idA === extractYouTubeId(b.mediaUrl) : a.mediaUrl === b.mediaUrl;
}

/** Deux plages [début, fin) qui se chevauchent ; sans fin, jusqu'au bout de la vidéo */
export function rangesOverlap(a, b) {
  const start = q => q.startTime ?? 0;
  const end = q => q.endTime ?? Infinity;
  return start(a) < end(b) && start(b) < end(a);
}
