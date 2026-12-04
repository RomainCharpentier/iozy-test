/**
 * Domaine métier pur - Autres réponses acceptées d'une question (A-02).
 *
 * `aliases` : textes que la comparaison accepte en plus de `answer` (« Attack on Titan »,
 * « L'Attaque des Titans » pour « Shingeki no Kyojin »). Secrets comme la réponse : jamais
 * envoyés avant la fin de la manche (`toPublicQuestion` les retire).
 */

import { normalizeAnswer } from './answerUtils.js';

export const ALIASES_MAX = 10;
export const ALIAS_MAX_LENGTH = 100;

/**
 * Alias valides : textes non vides, tronqués, sans doublon (après normalisation) ni copie de
 * la réponse, au plus ALIASES_MAX. Tout le reste est écarté en silence.
 */
export function cleanAliases(aliases, answer = '') {
  if (!Array.isArray(aliases)) return [];
  const seen = new Set([normalizeAnswer(answer || '')]);
  const clean = [];
  for (const alias of aliases) {
    if (clean.length >= ALIASES_MAX) break;
    if (typeof alias !== 'string') continue;
    const text = alias.trim().slice(0, ALIAS_MAX_LENGTH);
    const key = normalizeAnswer(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    clean.push(text);
  }
  return clean;
}

/** Contrôle à l'écriture : une liste de textes bornés */
export function isValidAliases(aliases) {
  return (
    Array.isArray(aliases)
    && aliases.length <= ALIASES_MAX
    && aliases.every(alias => typeof alias === 'string' && alias.trim() && alias.length <= ALIAS_MAX_LENGTH)
  );
}

/** Copie de la question avec ses alias nettoyés ; `aliases` retiré s'il est vide */
export function sanitizeQuestionAliases(question) {
  if (!question || typeof question !== 'object' || !('aliases' in question)) return question;
  const { aliases, ...rest } = question;
  const clean = cleanAliases(aliases, question.answer);
  return clean.length > 0 ? { ...rest, aliases: clean } : rest;
}

/** Copie de la question avec un alias de plus (s'il est nouveau) */
export function withAlias(question, alias) {
  const aliases = cleanAliases([...(question.aliases || []), alias], question.answer);
  return { ...question, aliases };
}
