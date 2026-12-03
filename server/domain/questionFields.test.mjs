import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  cleanFields,
  guessKeys,
  sanitizeQuestionFields,
  normalizeFieldAnswers,
  validateFieldAnswers,
} from './questionFields.js';
import { storeAnswer, validateAnswers } from './game.js';
import { toPublicQuestion } from './room.js';

const question = {
  answer: 'Despacito',
  fields: { artist: 'Luis Fonsi', year: '2017' },
  guess: ['artist'],
};

function playingRoom() {
  return {
    gameState: 'playing',
    players: [{ id: 'p1', socketId: 's1', score: 0 }],
    questions: [question],
    currentQuestionIndex: 0,
    game: {
      questionIndex: 0,
      startedAt: Date.now(),
      answers: {},
      fieldAnswers: {},
      validatedAnswers: {},
    },
  };
}

describe('questionFields', () => {
  test('cleanFields écarte clés invalides, valeurs vides et non texte', () => {
    assert.deepStrictEqual(
      cleanFields({ artist: ' Daft Punk ', 'Bad Key': 'x', year: '', n: 3, __proto__x: 'y' }),
      { artist: 'Daft Punk' }
    );
    assert.deepStrictEqual(cleanFields(null), {});
    assert.deepStrictEqual(cleanFields(['a']), {});
  });

  test('guessKeys ne garde que les clés présentes dans fields', () => {
    assert.deepStrictEqual(guessKeys({ fields: { artist: 'A' }, guess: ['artist', 'year', 'artist'] }), ['artist']);
    assert.deepStrictEqual(guessKeys({ fields: { artist: 'A' } }), []);
  });

  test('sanitizeQuestionFields retire fields et guess vides', () => {
    const out = sanitizeQuestionFields({ answer: 'x', fields: { artist: '' }, guess: ['artist'] });
    assert.ok(!('fields' in out) && !('guess' in out));
    const kept = sanitizeQuestionFields(question);
    assert.deepStrictEqual(kept.guess, ['artist']);
  });

  test('normalizeFieldAnswers refuse un non-objet et tronque', () => {
    assert.strictEqual(normalizeFieldAnswers('x'), null);
    assert.deepStrictEqual(normalizeFieldAnswers({ artist: 'abcdef', n: 1 }, 3), { artist: 'abc' });
  });

  test('validateFieldAnswers compare chaque champ à deviner', () => {
    assert.deepStrictEqual(validateFieldAnswers(question, { artist: 'luis fonsi' }), { artist: true });
    assert.deepStrictEqual(validateFieldAnswers(question, {}), { artist: false });
  });

  test('toPublicQuestion cache les valeurs mais garde guess', () => {
    const pub = toPublicQuestion(question);
    assert.ok(!('answer' in pub) && !('fields' in pub));
    assert.deepStrictEqual(pub.guess, ['artist']);
  });

  test('type et numéro sont publics et jamais à deviner', () => {
    const anime = { answer: 'Naruto', fields: { type: 'Opening', number: '1', song: 'Haruka Kanata' }, guess: ['type', 'song'] };
    assert.deepStrictEqual(toPublicQuestion(anime).publicFields, { type: 'Opening', number: '1' });
    assert.deepStrictEqual(guessKeys(anime), ['song']);
  });
});

describe('score par champ', () => {
  test('+1 pour le titre et +1 pour l\'artiste', () => {
    const room = playingRoom();
    storeAnswer(room, 's1', 'Despacito', { artist: 'Luis Fonsi', year: '2017' });
    const result = validateAnswers(room);
    assert.strictEqual(room.players[0].score, 2);
    assert.deepStrictEqual(result.validatedFields.p1, { artist: true });
    assert.strictEqual(result.validatedAnswers.p1, true);
    // le champ « year » n'est pas à deviner : ignoré
    assert.deepStrictEqual(room.game.fieldAnswers.p1, { artist: 'Luis Fonsi' });
  });

  test('un champ seul rapporte son point, sans réponse principale', () => {
    const room = playingRoom();
    storeAnswer(room, 's1', undefined, { artist: 'Luis Fonsi' });
    validateAnswers(room);
    assert.strictEqual(room.players[0].score, 1);
  });

  test('les envois successifs se complètent', () => {
    const room = playingRoom();
    storeAnswer(room, 's1', 'Despacito');
    storeAnswer(room, 's1', undefined, { artist: 'Luis Fonsi' });
    validateAnswers(room);
    assert.strictEqual(room.players[0].score, 2);
  });

  test('validée une seule fois', () => {
    const room = playingRoom();
    storeAnswer(room, 's1', 'Despacito', { artist: 'Luis Fonsi' });
    validateAnswers(room);
    validateAnswers(room);
    assert.strictEqual(room.players[0].score, 2);
  });
});
