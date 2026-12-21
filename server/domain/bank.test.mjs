import { describe, it } from 'node:test';
import assert from 'node:assert';
import { bankSummary, isValidTags, questionsForCategories, themesOf } from './bank.js';

describe('sous-thèmes', () => {
  const songs = [
    { id: '1', category: 'chansons', answer: 'A', tags: ['Années 80', 'Rock'] },
    { id: '2', category: 'chansons', answer: 'B', tags: ['Années 90'] },
    { id: '3', category: 'films', answer: 'C' },
  ];

  it('range un extrait sous ses thèmes et sous chaque thème:étiquette', () => {
    assert.deepStrictEqual(themesOf(songs[0]), ['chansons', 'chansons:Années 80', 'chansons:Rock']);
    assert.deepStrictEqual(themesOf(songs[2]), ['films']);
  });

  it('tire un sous-thème seul, ou avec un autre thème', () => {
    assert.deepStrictEqual(questionsForCategories(songs, ['chansons:Rock']).map(q => q.id), ['1']);
    assert.deepStrictEqual(questionsForCategories(songs, ['chansons:Années 90', 'films']).map(q => q.id), ['2', '3']);
  });

  it('compte les sous-thèmes dans le résumé public', () => {
    const summary = bankSummary(songs);
    assert.strictEqual(summary.categories['chansons:Années 80'], 1);
    assert.strictEqual(summary.categories.chansons, 2);
    assert.strictEqual(summary.total, 3);
  });

  it('refuse des étiquettes invalides', () => {
    assert.strictEqual(isValidTags(['Années 80']), true);
    assert.strictEqual(isValidTags(['a:b']), false);
    assert.strictEqual(isValidTags(['']), false);
    assert.strictEqual(isValidTags('Rock'), false);
  });
});
