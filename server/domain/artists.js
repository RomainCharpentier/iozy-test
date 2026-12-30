/**
 * Domaine métier pur - « Artistes » (`rules.artists`) : que des chansons, et l'artiste à trouver
 * en plus du titre. Toutes les chansons s'y prêtent, rien n'est à cocher extrait par extrait.
 */
import { categoriesOf, questionsForCategories } from './bank.js';
import { kindOfCategory } from './answerDictionary.js';
import { artistNames, cleanFields } from './questionFields.js';

/** Une chanson dont on connaît l'artiste (un opening d'anime n'en est pas une) */
export function isSongWithArtist(question) {
  return categoriesOf(question).some(category => kindOfCategory(category) === 'song')
    && Boolean(cleanFields(question.fields).artist);
}

/** Ce qu'il faut trouver en plus du titre (copies) : l'artiste dans ce jeu, rien dans les autres */
export function withArtists(questions, rules) {
  return questions.map(question => {
    const { guess: _guess, ...plain } = question;
    return rules?.artists && isSongWithArtist(plain) ? { ...plain, guess: ['artist'] } : plain;
  });
}

/** Les artistes des chansons de ces thèmes, un par un et triés, pour l'autocomplétion */
export function artistsFor(questions, categories) {
  const names = questionsForCategories(questions, categories)
    .filter(isSongWithArtist)
    .flatMap(question => artistNames(cleanFields(question.fields).artist));
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'fr'));
}
