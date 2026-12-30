/**
 * Domaine métier pur - Champs structurés d'une question (artiste, année, studio…).
 *
 * Une question garde `answer` comme champ principal (le titre). `fields` porte les autres
 * valeurs { clé: texte } ; `guess` liste les clés que les joueurs doivent aussi trouver en
 * partie (+1 point par champ juste). Les autres champs ne servent qu'à l'éditeur et au reveal.
 */

import { compareAnswers } from './answerUtils.js';

export const FIELD_KEY_RE = /^[a-z][a-zA-Z0-9]{0,23}$/;
export const FIELDS_MAX = 8;
/** Champs montrés aux joueurs dès la devinette (type et numéro d'un opening) : jamais à deviner */
export const PUBLIC_FIELD_KEYS = ['type', 'number'];
/** Seul le type (« Opening ») est montré pendant la devinette : le numéro attend le reveal */
export const SHOWN_FIELD_KEYS = ['type'];
export const FIELD_VALUE_MAX = 120;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Champs valides d'une question : clés conformes, valeurs texte non vides tronquées, au plus
 * FIELDS_MAX. Tout le reste est écarté en silence.
 */
export function cleanFields(fields) {
  if (!isPlainObject(fields)) return {};
  const clean = {};
  for (const [key, value] of Object.entries(fields)) {
    if (Object.keys(clean).length >= FIELDS_MAX) break;
    if (!FIELD_KEY_RE.test(key) || typeof value !== 'string') continue;
    const text = value.trim().slice(0, FIELD_VALUE_MAX);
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

/** « Lady Gaga, Bruno Mars » : les artistes d'une chanson, un par un */
export function artistNames(artist) {
  return artist.split(',').map(name => name.trim()).filter(Boolean);
}

/** Un champ est-il juste ? Pour l'artiste d'un duo, un seul suffit ; aucun nom faux à côté */
export function matchesField(key, answer, expected) {
  if (compareAnswers(answer, expected)) return true;
  if (key !== 'artist' || typeof answer !== 'string') return false;
  const names = artistNames(expected);
  const isOne = text => names.some(name => compareAnswers(text, name));
  const typed = answer.split(/,|&|\s(?:et|and|feat\.?|ft\.?)\s/i).map(text => text.trim()).filter(Boolean);
  return isOne(answer) || (typed.length > 1 && typed.every(isOne));
}

/** Juste/faux de chaque champ à deviner pour les réponses d'un joueur */
export function validateFieldAnswers(question, fieldAnswers) {
  const fields = cleanFields(question?.fields);
  const result = {};
  for (const key of guessKeys(question)) {
    result[key] = matchesField(key, fieldAnswers?.[key] ?? '', fields[key]);
  }
  return result;
}
