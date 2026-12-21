import { test } from 'node:test';
import assert from 'node:assert';
import { matchesAnswer } from './answerUtils.js';

test('sigle exact d\'un titre de trois mots ou plus', () => {
  const mha = { answer: 'My Hero Academia' };
  assert.ok(matchesAnswer('MHA', mha));
  assert.ok(matchesAnswer('m.h.a', mha));
  assert.ok(matchesAnswer('adt', { answer: "L'Attaque des Titans" }), 'sans l\'article');
  assert.ok(matchesAnswer('bnha', { answer: 'My Hero Academia', aliases: ['Boku no Hero Academia'] }), 'sigle d\'un alias');
  assert.ok(!matchesAnswer('mh', mha), 'trop court');
  assert.ok(!matchesAnswer('mhx', mha), 'pas de faute tolérée');
  assert.ok(!matchesAnswer('op', { answer: 'One Piece' }), 'deux mots : pas de sigle');
});
