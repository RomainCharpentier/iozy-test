import { test } from 'node:test';
import assert from 'node:assert';
import { matchesAnswer, otherAcceptedAnswers } from './answerUtils.js';

test('sigle exact d\'un titre de trois mots ou plus', () => {
  const mha = { answer: 'My Hero Academia' };
  assert.ok(matchesAnswer('MHA', mha));
  assert.ok(matchesAnswer('m.h.a', mha));
  assert.ok(matchesAnswer('adt', { answer: "L'Attaque des Titans" }), 'sans l\'article');
  assert.deepStrictEqual(
    otherAcceptedAnswers({ answer: 'My Hero Academia', aliases: ['Boku no Hero Academia'] }),
    ['Boku no Hero Academia', 'MHA', 'BNHA'],
    'noms puis sigles, montrés à la révélation'
  );
  assert.deepStrictEqual(
    otherAcceptedAnswers({ answer: 'Grand Theft Auto', aliases: ['GTA'] }),
    ['GTA'],
    'un sigle déjà écrit ne se répète pas'
  );
  assert.deepStrictEqual(otherAcceptedAnswers({ answer: 'Naruto' }), []);
  assert.deepStrictEqual(otherAcceptedAnswers({ answer: 'Psycho-Pass', aliases: ['Psycho Pass'] }), []);
  assert.ok(matchesAnswer('bnha', { answer: 'My Hero Academia', aliases: ['Boku no Hero Academia'] }), 'sigle d\'un alias');
  assert.ok(!matchesAnswer('mh', mha), 'trop court');
  assert.ok(!matchesAnswer('mhx', mha), 'pas de faute tolérée');
  assert.ok(!matchesAnswer('op', { answer: 'One Piece' }), 'deux mots : pas de sigle');
});
