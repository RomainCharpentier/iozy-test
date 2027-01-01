/**
 * Le dictionnaire d'autocomplétion d'une partie (A-03.2) : les réponses et alias des
 * thèmes choisis, plus des titres leurres du même genre, triés. La liste ne dit ni
 * quels titres sont dans la banque ni lequel va avec l'extrait en cours.
 */
import { DECOY_TITLES } from './decoyTitles.js';
import { normalizeAnswer } from './answerUtils.js';
import { suggestionsFor } from './bank.js';

/** Même lecture que le client (`src/lib/questionFields.ts`) : l'id d'un thème dit son genre */
const KIND_OF_CATEGORY = [
  ['series', /dessins?-anim/],
  ['film', /films?-anim/],
  ['anime', /anim[eé]s?|manga/],
  ['song', /chanson|musique|music|song|single|tube/],
  ['game', /jeux?|game|vid[eé]oludique/],
  ['series', /s[eé]ries?|tv|t[eé]l[eé]/],
  ['film', /films?|cin[eé]ma|movie|disney/],
];

/** Les genres d'un groupe de thèmes, le premier par défaut. Comme `src/lib/questionFields.ts` */
const GROUP_KINDS = {
  animes: ['anime'],
  musique: ['song'],
  disney: ['film', 'series'],
  ecrans: ['film', 'series'],
  jeux: ['game'],
};

/** Les groupes choisis des thèmes ajoutés, tenus à jour par `categoryRepository` */
let themeGroups = new Map();
export function setThemeGroups(themes) {
  themeGroups = new Map(themes.map(({ id, group }) => [id, group]));
}

/** Le genre d'un thème ajouté est celui de son groupe ; sinon `own`, lu dans son id */
export function kindInGroup(category, own) {
  const kinds = GROUP_KINDS[themeGroups.get(String(category ?? '').split(':')[0])];
  return !kinds || kinds.includes(own) ? own : kinds[0];
}

export function kindOfCategory(category) {
  const id = String(category ?? '').toLowerCase();
  return kindInGroup(category, KIND_OF_CATEGORY.find(([, re]) => re.test(id))?.[0] ?? null);
}

/**
 * Un leurre est écarté s'il est une réponse de la banque, ou s'il la précise
 * (« Zelda » dans la banque : pas de « The Legend of Zelda: … » à côté, sinon le
 * joueur qui choisit le titre complet serait jugé faux).
 */
function shadowsBankAnswer(decoy, bankKeys) {
  const key = normalizeAnswer(decoy);
  if (!key) return true;
  for (const answer of bankKeys) {
    if (key === answer || key.startsWith(`${answer} `) || key.includes(` ${answer} `) || key.endsWith(` ${answer}`)) {
      return true;
    }
  }
  return false;
}

export function dictionaryFor(questions, categories) {
  const bank = suggestionsFor(questions, categories);
  const bankKeys = new Set(bank.map(normalizeAnswer).filter(Boolean));
  const kinds = new Set(categories.map(kindOfCategory).filter(Boolean));
  const words = new Set(bank);
  for (const kind of kinds) {
    for (const decoy of DECOY_TITLES[kind] ?? []) {
      if (!shadowsBankAnswer(decoy, bankKeys)) words.add(decoy);
    }
  }
  return [...words].sort((a, b) => a.localeCompare(b, 'fr'));
}
