/**
 * A-03.2 : le dictionnaire d'autocomplétion est plus large que la banque.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert';
import { dictionaryFor, kindOfCategory } from './answerDictionary.js';
import { DECOY_TITLES } from './decoyTitles.js';
import { normalizeAnswer } from './answerUtils.js';

const q = (id, category, answer, extra = {}) => ({ id, category: [category], mediaUrl: `https://youtu.be/${id}`, answer, ...extra });

describe('Dictionnaire d’autocomplétion', () => {
  test('le genre se lit dans l’id du thème', () => {
    assert.strictEqual(kindOfCategory('animes'), 'anime');
    assert.strictEqual(kindOfCategory('chansons'), 'song');
    assert.strictEqual(kindOfCategory('series'), 'series');
    assert.strictEqual(kindOfCategory('films'), 'film');
    assert.strictEqual(kindOfCategory('jeux'), 'game');
    assert.strictEqual(kindOfCategory('films-animes'), 'film', 'pas un anime');
    assert.strictEqual(kindOfCategory('youtubeurs'), 'song');
    assert.strictEqual(kindOfCategory('cuisine'), null);
  });

  test('chaque genre a assez de leurres, sans doublon même après normalisation', () => {
    for (const [kind, titles] of Object.entries(DECOY_TITLES)) {
      assert.ok(titles.length >= 100, `${kind} : ${titles.length}`);
      const keys = titles.map(normalizeAnswer);
      assert.strictEqual(new Set(keys).size, keys.length, kind);
    }
  });

  test('une petite banque donne plus de 500 titres sur cinq thèmes, ses réponses comprises', () => {
    const bank = [
      q('a', 'animes', 'Naruto', { aliases: ['Naruto Uzumaki'] }),
      q('b', 'chansons', 'Africa'),
      q('c', 'series', 'Friends'),
      q('d', 'films', 'Le Roi Lion'),
      q('e', 'jeux', 'Tetris'),
    ];
    const words = dictionaryFor(bank, ['animes', 'chansons', 'series', 'films', 'jeux']);
    assert.ok(words.length >= 500, String(words.length));
    for (const answer of ['Naruto', 'Naruto Uzumaki', 'Africa', 'Friends', 'Le Roi Lion', 'Tetris']) {
      assert.ok(words.includes(answer), answer);
    }
    assert.ok(words.includes('Narcos') && words.includes('Cowboy Bebop'));
    assert.deepStrictEqual(words, [...words].sort((x, y) => x.localeCompare(y, 'fr')));
    assert.ok(!JSON.stringify(words).includes('youtu'));
  });

  test('seuls les genres des thèmes choisis', () => {
    const words = dictionaryFor([q('a', 'animes', 'Naruto')], ['animes']);
    assert.ok(words.includes('Cowboy Bebop'));
    assert.ok(!words.includes('Narcos') && !words.includes('Tetris'));
    assert.deepStrictEqual(dictionaryFor([q('x', 'cuisine', 'Ratatouille')], ['cuisine']), ['Ratatouille']);
  });

  test('pas de leurre qui précise une réponse de la banque', () => {
    const words = dictionaryFor([q('z', 'jeux', 'Zelda'), q('w', 'jeux', 'Wii')], ['jeux']);
    assert.ok(!words.some(w => /zelda/i.test(w) && w !== 'Zelda'));
    assert.ok(!words.includes('Wii Sports') && !words.includes('Wii Fit'));
    assert.ok(words.includes('Mario Kart'));
  });
});
