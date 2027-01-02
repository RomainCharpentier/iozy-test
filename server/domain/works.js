/**
 * Domaine métier pur - Ce que tous les sons d'une œuvre ont en commun : ses autres titres
 * acceptés (`aliases`) et son indice. Une œuvre = même réponse et même genre ; animes et dessins
 * animés vont ensemble, pas les séries (le « One Piece » de Netflix). Jamais les chansons : deux chansons peuvent avoir le même titre.
 */
import { isDeepStrictEqual } from 'node:util';
import { kindOfCategory } from './answerDictionary.js';
import { compact } from './answerSuggest.js';
import { normalizeAnswer } from './answerUtils.js';
import { cleanAliases } from './questionAliases.js';

function kindOf(question) {
  const kinds = [question.category].flat().map(id => (id === 'dessins-animes' ? 'anime' : kindOfCategory(id)));
  return kinds.includes('song') ? 'song' : kinds[0];
}

/** L'œuvre d'un son, ou null s'il n'en partage pas */
function workKey(question) {
  const title = normalizeAnswer(question.answer);
  const kind = kindOf(question);
  return title && kind !== 'song' ? `${kind}|${title}` : null;
}

/** L'indice d'un film (Disney compris) dit la chanson : chaque son garde le sien */
const sharesHint = question => kindOf(question) !== 'film';

/** Le son avec les titres et l'indice donnés ; lui-même s'il les a déjà */
function withShared(question, { aliases, hint }) {
  const { aliases: _aliases, hint: ownHint, ...rest } = question;
  const names = cleanAliases(aliases, question.answer);
  const clue = sharesHint(question) ? hint : ownHint;
  const next = { ...rest, ...(clue ? { hint: clue } : {}), ...(names.length > 0 ? { aliases: names } : {}) };
  return isDeepStrictEqual(next, question) ? question : next;
}

const all = bank => Object.values(bank).flat();

/** Les autres sons de la même œuvre */
function siblingsOf(bank, question) {
  const key = workKey(question);
  return key ? all(bank).filter(other => other.id !== question.id && workKey(other) === key) : [];
}

/**
 * Un son qu'on enregistre et ce qu'il change aux autres de son œuvre : `{ question, siblings }`.
 * Resté dans son œuvre (`current`), ses titres et son indice valent pour tous. Arrivé d'une autre
 * réponse, il prend ceux de l'œuvre ; nouveau (`current` absent), il y ajoute ses titres.
 */
export function shareWork(bank, question, current) {
  const others = siblingsOf(bank, question);
  if (others.length === 0) return { question, siblings: [] };
  const hint = others.find(other => other.hint)?.hint ?? question.hint;
  const known = others.flatMap(other => other.aliases ?? []);
  let shared = { aliases: question.aliases ?? [], hint: question.hint };
  if (!current) shared = { aliases: [...known, ...shared.aliases], hint };
  else if (workKey(current) !== workKey(question)) shared = { aliases: known, hint };
  else if (isDeepStrictEqual(shared, { aliases: current.aliases ?? [], hint: current.hint })) {
    return { question, siblings: [] };
  }
  const changed = others.map(other => [other, withShared(other, shared)]).filter(([before, after]) => before !== after);
  // Un son rangé dans deux thèmes n'y compte qu'une fois
  const siblings = [...new Map(changed.map(([, after]) => [after.id, after])).values()];
  return { question: withShared(question, shared), siblings };
}

/** Les titres des œuvres de la banque du même genre que ces thèmes ; sans thème, toutes */
export function knownTitles(bank, categories) {
  const kind = categories.length > 0 ? kindOf({ category: categories }) : null;
  if (kind === 'song') return [];
  const sounds = all(bank).filter(sound => (kind ? kindOf(sound) === kind : kindOf(sound) !== 'song'));
  return [...new Set(sounds.map(sound => sound.answer))].sort((a, b) => a.localeCompare(b, 'fr'));
}

/**
 * Une proposition (IA, référentiel) qui parle d'une œuvre de la banque en prend le titre, les autres
 * titres et l'indice : « REBORN! » chez AniList est notre « Katekyo Hitman Reborn! ». Jamais ceux
 * d'une suite : « Shrek 2 » accepte aussi « Shrek ». `kept` : la réponse déjà retenue garde son titre.
 */
export function asKnownWork(bank, found, categories, kept = '') {
  const kind = categories.length > 0 ? kindOf({ category: categories }) : null;
  const name = compact(found.answer);
  if (!kind || kind === 'song' || !name) return found;
  const sounds = all(bank).filter(sound => kindOf(sound) === kind);
  let known = sounds.filter(sound => compact(sound.answer) === name);
  if (known.length === 0 && compact(kept) !== name) {
    const others = (found.aliases ?? []).map(compact);
    known = sounds.filter(sound => {
      const title = compact(sound.answer);
      if (title.startsWith(name)) return false;
      return (sound.aliases ?? []).some(alias => compact(alias) === name)
        || (others.includes(title) && !name.startsWith(title));
    });
    if (new Set(known.map(sound => compact(sound.answer))).size > 1) return found;
  }
  if (known.length === 0) return found;
  const aliases = known.find(sound => sound.aliases?.length)?.aliases ?? found.aliases;
  const hint = (sharesHint(known[0]) && known.find(sound => sound.hint)?.hint) || found.hint;
  return { ...found, answer: known[0].answer, aliases, hint };
}

/** Le plus fréquent, le premier à égalité */
function mostCommon(values) {
  const counts = new Map();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best), [undefined, 0])[0];
}

/** La banque où tous les sons d'une œuvre sont d'accord : tous leurs titres, l'indice le plus fréquent */
export function unifyWorks(bank) {
  const works = Map.groupBy(all(bank), workKey);
  const sharedOf = new Map(
    [...works].map(([key, sounds]) => [
      key,
      { aliases: sounds.flatMap(sound => sound.aliases ?? []), hint: mostCommon(sounds.map(sound => sound.hint)), alone: sounds.length < 2 },
    ])
  );
  return Object.fromEntries(
    Object.entries(bank).map(([category, sounds]) => [
      category,
      sounds.map(sound => {
        const shared = sharedOf.get(workKey(sound));
        return workKey(sound) === null || shared.alone ? sound : withShared(sound, shared);
      }),
    ])
  );
}
