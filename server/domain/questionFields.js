/**
 * Domaine métier pur - Champs structurés d'une question (artiste, chanson, année…).
 *
 * Une question garde `answer` comme champ principal (le titre). `fields` porte les autres
 * valeurs { clé: texte } ; `guess` liste les clés que les joueurs doivent aussi trouver en
 * partie (+1 point par champ juste, un demi pour un seul artiste d'un duo). Les autres champs ne servent qu'à l'éditeur et au reveal.
 */

import { compareAnswers } from './answerUtils.js';

export const FIELD_KEY_RE = /^[a-z][a-zA-Z0-9]{0,23}$/;
export const FIELDS_MAX = 8;
/** Champs montrés aux joueurs dès la devinette (type et numéro d'un opening) : jamais à deviner */
export const PUBLIC_FIELD_KEYS = ['type', 'number'];
/** Seul le type (« Opening ») est montré pendant la devinette : le numéro attend le reveal */
export const SHOWN_FIELD_KEYS = ['type'];
export const FIELD_VALUE_MAX = 120;

// « x » en minuscule seulement, et jamais devant un autre séparateur : « Lil Nas X × … » reste entier.
// La virgule de « Fear, and Loathing in Las Vegas » est dans le nom.
const BETWEEN_ARTISTS = /\s*,(?!\s*and\b|\d)\s*|\s+(?:×|x(?!\s+(?:×|feat|ft))|[Ff](?:ea)?t\.?)\s+/;

/** « Lady Gaga, Bruno Mars », « X feat. Y », « X x Y » : les artistes d'un morceau, un par un */
export function artistNames(artist) {
  return artist.split(BETWEEN_ARTISTS).map(name => name.trim()).filter(Boolean);
}

/** Feat ou duo, une seule écriture dans toute l'app : « Lady Gaga × Bruno Mars », le principal d'abord */
export const formatArtists = artist => artistNames(artist).join(' × ');

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Champs valides d'une question : clés conformes, valeurs texte non vides tronquées, au plus
 * FIELDS_MAX. Tout le reste est écarté en silence, le studio aussi (retiré le 2027-01-02, d'anciens
 * extraits l'ont encore). Un feat ou un duo prend son écriture commune.
 */
export function cleanFields(fields) {
  if (!isPlainObject(fields)) return {};
  const clean = {};
  for (const [key, value] of Object.entries(fields)) {
    if (Object.keys(clean).length >= FIELDS_MAX) break;
    if (!FIELD_KEY_RE.test(key) || key === 'studio' || typeof value !== 'string') continue;
    const text = (key === 'artist' ? formatArtists(value) : value.trim()).slice(0, FIELD_VALUE_MAX);
    if (text) clean[key] = text;
  }
  return clean;
}

/** Clés à deviner : celles de `guess` qui ont une valeur dans `fields` (sans doublon) */
export function guessKeys(question) {
  if (!question || !Array.isArray(question.guess)) return [];
  const fields = cleanFields(question.fields);
  return [...new Set(question.guess)].filter(
    (key) => typeof key === 'string' && !PUBLIC_FIELD_KEYS.includes(key) && Object.hasOwn(fields, key)
  );
}

/**
 * Copie de la question avec `fields` et `guess` nettoyés ; retirés s'ils sont vides.
 * La question d'origine n'est pas modifiée.
 */
export function sanitizeQuestionFields(question) {
  if (!isPlainObject(question) || (!('fields' in question) && !('guess' in question))) {
    return question;
  }
  const { fields: _fields, guess: _guess, ...rest } = question;
  const fields = cleanFields(question.fields);
  if (Object.keys(fields).length === 0) return rest;
  const guess = guessKeys({ fields, guess: question.guess });
  return guess.length > 0 ? { ...rest, fields, guess } : { ...rest, fields };
}

export function sanitizeQuestionsFields(questions) {
  return Array.isArray(questions) ? questions.map(sanitizeQuestionFields) : questions;
}

/**
 * Réponses d'un joueur pour les champs à deviner : seules les clés demandées, texte tronqué.
 * Renvoie null si le payload n'est pas un objet.
 */
export function normalizeFieldAnswers(fieldAnswers, answerMax = 200) {
  if (!isPlainObject(fieldAnswers)) return null;
  const clean = {};
  for (const [key, value] of Object.entries(fieldAnswers)) {
    if (!FIELD_KEY_RE.test(key) || typeof value !== 'string') continue;
    if (Object.keys(clean).length >= FIELDS_MAX) break;
    clean[key] = value.slice(0, answerMax);
  }
  return clean;
}

/** Ce qu'il y a à trouver dans un champ : chaque artiste d'un duo, sinon la valeur entière */
export const partsOf = (key, expected) => (key === 'artist' ? artistNames(expected) : [expected]);

/**
 * Les parties trouvées par une réponse. Un nom faux à côté du bon ne l'annule pas, mais plus de
 * noms que d'artistes ne donne rien : sinon il suffirait d'en réciter une liste.
 */
export function foundParts(key, answer, expected) {
  const parts = partsOf(key, expected);
  if (compareAnswers(answer, expected)) return parts;
  if (key !== 'artist' || typeof answer !== 'string') return [];
  const isOne = text => parts.some(name => compareAnswers(text, name));
  // Tapé en minuscules, « lil nas x feat … » : ce x-là n'est pas un séparateur
  const typed = answer.split(/,|\s(?:feat\.?|ft\.?|×|x(?!\s+(?:×|&|et\s|and\s|feat|ft)))\s/i)
    // « Bigflo et Oli » est un seul nom
    .flatMap(text => (isOne(text) ? [text] : text.split(/&|\s(?:et|and)\s/i)))
    .map(text => text.trim()).filter(Boolean);
  const found = typed.length > parts.length ? [] : parts.filter(name => typed.some(text => compareAnswers(text, name)));
  // En dernier seulement : comparée entière, « Lady Gaga feat. Bruno Mars » ne vaut que le premier nom
  return found.length > 0 || typed.length > parts.length ? found : parts.filter(name => compareAnswers(answer, name));
}

/** `true` : tout est trouvé ; `0.5` : une partie des artistes, un demi-point ; `false` */
export const verdictOf = (found, parts) => found.length >= parts.length || (found.length > 0 && 0.5);

/** Verdict (`verdictOf`) de chaque champ à deviner pour les réponses d'un joueur */
export function validateFieldAnswers(question, fieldAnswers) {
  const fields = cleanFields(question?.fields);
  const result = {};
  for (const key of guessKeys(question)) {
    result[key] = verdictOf(foundParts(key, fieldAnswers?.[key] ?? '', fields[key]), partsOf(key, fields[key]));
  }
  return result;
}
