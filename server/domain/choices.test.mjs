import { test, describe } from 'node:test';
import assert from 'node:assert';
import { withChoices, CHOICE_COUNT } from './choices.js';
import { normalizeRules, submitGuess, everyoneDone, attemptsOf } from './round.js';
import { startGame, restartGame, storeAnswer, validateAnswers } from './game.js';
import { createRoom, addPlayer, toPublicQuestion } from './room.js';
import { matchesAnswer } from './answerUtils.js';

const RULES = { mode: 'classic', choices: true };
const q = (id, answer, category = 'films', extra = {}) => ({ id, answer, category, type: 'video', ...extra });
const films = ['Alien', 'Titanic', 'Gladiator', 'Avatar', 'Rocky', 'Shrek'].map((t, i) => q(`f${i}`, t));

function roomWith(rules, pool = films) {
  const room = createRoom('ABC123', 'a', 'sa', 'A', ['films'], 20);
  addPlayer(room, 'b', 'sb', 'B');
  room.rules = normalizeRules(rules);
  startGame(room, pool, 20, 2);
  room.game.startedAt = Date.now() - 1000;
  return room;
}
const wrongOf = question => question.choices.find(c => c !== question.answer);

describe('Quatre choix : les titres proposés', () => {
  test('quatre titres différents du même thème, dont la bonne réponse', () => {
    const pool = [...films, ...['Tetris', 'Doom'].map((t, i) => q(`j${i}`, t, 'jeux'))];
    for (const drawn of withChoices(films, RULES, pool)) {
      assert.strictEqual(new Set(drawn.choices).size, CHOICE_COUNT);
      assert.ok(drawn.choices.includes(drawn.answer));
      assert.ok(!drawn.choices.includes('Tetris') && !drawn.choices.includes('Doom'));
    }
  });

  test('un seul titre est juste : ni alias, ni suite, ni second extrait de la même œuvre', () => {
    const pool = [
      q('1', 'Naruto', 'animes-openings', { aliases: ['Ninja blond'] }),
      q('2', 'Naruto Shippuden', 'animes-openings'),
      q('3', 'naruto', 'animes-openings'),
      q('4', 'Ninja blond', 'animes-openings'),
    ];
    for (let i = 0; i < 30; i++) {
      const [drawn] = withChoices([pool[0]], RULES, pool);
      assert.strictEqual(drawn.choices.length, CHOICE_COUNT); // complétés par les leurres
      assert.strictEqual(drawn.choices.filter(c => matchesAnswer(c, pool[0])).length, 1);
      assert.ok(!drawn.choices.includes('Naruto Shippuden'));
    }
  });

  test('la bonne réponse n\'a pas de place fixe', () => {
    const places = new Set();
    for (let i = 0; i < 200; i++) {
      const [drawn] = withChoices([films[0]], RULES, films);
      places.add(drawn.choices.indexOf('Alien'));
    }
    assert.strictEqual(places.size, 4);
  });

  test('les titres de la même époque passent d\'abord', () => {
    const pool = [
      q('0', 'Alien', 'films', { tags: ['Années 80'] }),
      ...['Rocky', 'Tron', 'Gremlins'].map((t, i) => q(`o${i}`, t, 'films', { tags: ['Années 80'] })),
      ...['Avatar', 'Shrek', 'Dune'].map((t, i) => q(`n${i}`, t, 'films', { tags: ['Années 2000'] })),
    ];
    const [drawn] = withChoices([pool[0]], RULES, pool);
    assert.deepStrictEqual([...drawn.choices].sort(), ['Alien', 'Gremlins', 'Rocky', 'Tron']);
  });

  test('sans l\'option, aucun titre proposé, même reçu d\'un client', () => {
    const [drawn] = withChoices([{ ...films[0], choices: ['x'] }], normalizeRules({}), films);
    assert.ok(!('choices' in drawn));
  });

  test('rien d\'autre à écrire, la banque reste intacte', () => {
    const song = q('s', 'Thriller', 'chansons', { fields: { artist: 'Michael Jackson' }, guess: ['artist'] });
    const [drawn] = withChoices([song], RULES, [song]);
    assert.ok(!('guess' in drawn));
    assert.deepStrictEqual(song.guess, ['artist']);
    assert.ok(!('choices' in song));
  });
});

describe('Quatre choix : un seul essai', () => {
  test('la partie et sa revanche ont leurs titres, la réponse reste secrète', () => {
    const room = roomWith(RULES);
    assert.ok(room.questions.every(x => x.choices.length === CHOICE_COUNT));
    const shown = toPublicQuestion(room.questions[0]);
    assert.strictEqual(shown.choices.length, CHOICE_COUNT);
    assert.ok(!('answer' in shown));
    restartGame(room);
    assert.ok(room.questions.every(x => x.choices.length === CHOICE_COUNT));
  });

  test('classique : le premier choix reste, un titre hors liste est refusé', () => {
    const room = roomWith(RULES);
    const [question] = room.questions;
    assert.strictEqual(storeAnswer(room, 'sa', 'Un autre film').isValid, false);
    const wrong = wrongOf(question);
    assert.strictEqual(storeAnswer(room, 'sa', wrong).isValid, true);
    assert.strictEqual(storeAnswer(room, 'sa', wrong).isValid, true); // renvoi après une coupure
    assert.strictEqual(storeAnswer(room, 'sa', question.answer).isValid, false);
    assert.strictEqual(room.game.answers.a, wrong);
    storeAnswer(room, 'sb', question.answer);
    validateAnswers(room);
    assert.deepStrictEqual(room.players.map(p => p.score), [0, 1]);
  });

  test('classique : la manche finit quand tous les connectés ont choisi', () => {
    const room = roomWith(RULES);
    storeAnswer(room, 'sa', room.questions[0].answer);
    assert.strictEqual(everyoneDone(room), false);
    storeAnswer(room, 'sb', room.questions[0].answer);
    assert.strictEqual(everyoneDone(room), true);
    const typed = roomWith({ mode: 'classic' });
    storeAnswer(typed, 'sa', 'Alien');
    storeAnswer(typed, 'sb', 'Alien');
    assert.strictEqual(everyoneDone(typed), false);
  });

  test('rapidité : un essai, quel que soit le réglage', () => {
    const room = roomWith({ ...RULES, mode: 'speed', attempts: 5 });
    const [question] = room.questions;
    assert.strictEqual(attemptsOf(room), 1);
    assert.strictEqual(submitGuess(room, 'a', 'Un autre film').reason, 'UNKNOWN_CHOICE');
    assert.strictEqual(submitGuess(room, 'a', wrongOf(question)).attemptsLeft, 0);
    assert.strictEqual(submitGuess(room, 'a', question.answer).reason, 'NO_ATTEMPT_LEFT');
  });
});
