/**
 * Domaine métier pur - « Quatre choix » : au lieu d'écrire, chacun choisit parmi quatre
 * titres (`rules.choices`), un seul essai. Tirés une fois par partie, les mêmes pour tous.
 */

import { matchesAnswer, normalizeAnswer } from './answerUtils.js';
import { kindOfCategory } from './answerDictionary.js';
import { DECOY_TITLES } from './decoyTitles.js';
import { shuffle } from './questionDraw.js';

export const CHOICE_COUNT = 4;

const themeOf = question => [question.category].flat()[0];

/** L'un contient l'autre (« Naruto », « Naruto Shippuden ») : les deux sembleraient justes */
function overlaps(a, b) {
  const [x, y] = [a, b].map(text => ` ${normalizeAnswer(text)} `);
  return x.includes(y) || y.includes(x);
}

/** Les quatre titres d'une question : la réponse et trois autres, dans le désordre */
function choicesFor(question, pool, random) {
  const answer = question.answer.trim();
  const theme = themeOf(question);
  const sharedTags = other => (other.tags ?? []).filter(tag => question.tags?.includes(tag)).length;
  const others = shuffle(pool.filter(other => typeof other?.answer === 'string' && other.answer.trim()), random);
  const sameTheme = others
    .filter(other => themeOf(other) === theme)
    .sort((a, b) => sharedTags(b) - sharedTags(a));
  // Thème trop petit : des titres connus du même genre, puis le reste de la banque tirée
  const known = shuffle(DECOY_TITLES[kindOfCategory(theme)] ?? [], random).map(title => ({ answer: title }));

  const titles = [answer];
  for (const other of [...sameTheme, ...known, ...others]) {
    if (titles.length === CHOICE_COUNT) break;
    const title = other.answer.trim();
    if (titles.some(taken => overlaps(taken, title))) continue;
    if (matchesAnswer(title, question) || matchesAnswer(answer, other)) continue;
    titles.push(title);
  }
  return shuffle(titles, random);
}

/** Pose les titres sur chaque question (copies) ; les champs à deviner en plus disparaissent */
export function withChoices(questions, rules, pool, random = Math.random) {
  return questions.map(question => {
    const { choices: _ignored, ...plain } = question;
    if (!rules?.choices || typeof plain.answer !== 'string' || !plain.answer.trim()) return plain;
    delete plain.guess;
    return { ...plain, choices: choicesFor(plain, pool, random) };
  });
}
