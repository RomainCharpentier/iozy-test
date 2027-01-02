/**
 * Domaine métier pur - Fusion de la banque livrée avec le dépôt (`shipped`) et de la banque
 * modifiée en ligne (`saved`), à partir de la dernière banque livrée déjà fusionnée (`base`) :
 * sans elle, un extrait supprimé en ligne ressemblerait à un extrait ajouté au dépôt.
 * Ce qui a été touché en ligne l'emporte toujours.
 */
import { isDeepStrictEqual } from 'node:util';
import { questionKey } from './bank.js';
import { rangesOverlap, sameMedia } from './questionMedia.js';

/** `{ clé: { question, categories } }` ; les thèmes sont ceux où l'extrait est rangé */
function indexBank(bank) {
  const index = new Map();
  for (const [category, questions] of Object.entries(bank)) {
    for (const question of questions) {
      const key = questionKey(question);
      if (!index.has(key)) index.set(key, { question, categories: new Set() });
      index.get(key).categories.add(category);
    }
  }
  return index;
}

/** Même contenu, sans compter la version ni la forme de `category` (chaîne ou liste) */
function sameEntry(a, b) {
  if (!a || !b) return a === b;
  const content = ({ question }) => ({ ...question, updatedAt: null, category: null });
  return isDeepStrictEqual(a.categories, b.categories) && isDeepStrictEqual(content(a), content(b));
}

const SHARED = ['aliases', 'hint'];
const withoutShared = entry => entry && { ...entry, question: { ...entry.question, aliases: null, hint: null } };

/**
 * L'extrait du dépôt, avec les titres et l'indice changés en ligne : un titre ajouté à une œuvre
 * touche tous ses sons, qui doivent quand même recevoir les corrections du dépôt.
 */
function keepShared(next, before, current) {
  const question = { ...next };
  for (const key of SHARED) {
    if (!current || isDeepStrictEqual(before?.question[key], current.question[key])) continue;
    if (current.question[key] === undefined) delete question[key];
    else question[key] = current.question[key];
  }
  return question;
}

/** La banque fusionnée `{ thème: Question[] }`, sans muter les entrées. */
export function mergeBanks({ base, shipped, saved }) {
  const merged = Object.fromEntries(Object.entries(saved).map(([category, questions]) => [category, [...questions]]));
  const [inBase, inShipped, inSaved] = [base, shipped, saved].map(indexBank);

  for (const key of new Set([...inBase.keys(), ...inShipped.keys()])) {
    const [before, next, current] = [inBase, inShipped, inSaved].map(index => index.get(key));
    // Rien de neuf dans le dépôt, ou l'extrait a été touché (ou supprimé) en ligne
    if (sameEntry(before, next) || !sameEntry(withoutShared(before), withoutShared(current))) continue;
    const isSame = question => questionKey(question) === key;
    if (!before && Object.values(merged).flat().some(q => sameMedia(q, next.question) && rangesOverlap(q, next.question))) {
      continue;
    }
    for (const category of new Set([...Object.keys(merged), ...(next?.categories ?? [])])) {
      const list = (merged[category] ??= []);
      const at = list.findIndex(isSame);
      if (next?.categories.has(category)) list.splice(at < 0 ? list.length : at, at < 0 ? 0 : 1, keepShared(next.question, before, current));
      else if (at >= 0) list.splice(at, 1);
    }
  }
  return merged;
}
