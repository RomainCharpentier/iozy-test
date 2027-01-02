import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import {
  cleanFields,
  formatArtists,
  foundParts,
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
      cleanFields({ artist: ' Daft Punk ', studio: 'Pierrot', 'Bad Key': 'x', year: '', n: 3, __proto__x: 'y' }),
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
    assert.deepStrictEqual(toPublicQuestion(anime).publicFields, { type: 'Opening' });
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

describe('Feat et duos', () => {
  test('une seule écriture, sans couper un nom de groupe', () => {
    for (const [typed, shown] of [
      ['Lady Gaga, Bruno Mars', 'Lady Gaga × Bruno Mars'],
      ['Lady Gaga,Bruno Mars', 'Lady Gaga × Bruno Mars'],
      ['ALI feat. AKLO', 'ALI × AKLO'],
      ['Jul Ft SCH, Naps', 'Jul × SCH × Naps'],
      ['MAN WITH A MISSION x milet', 'MAN WITH A MISSION × milet'],
      ['Lil Nas X × Billy Ray Cyrus', 'Lil Nas X × Billy Ray Cyrus'],
      ['Lil Nas X feat. Billy Ray Cyrus', 'Lil Nas X × Billy Ray Cyrus'],
      ['Bigflo & Oli, Julien Doré', 'Bigflo & Oli × Julien Doré'],
      ['McFly et Carlito', 'McFly et Carlito'],
      ['Earth Wind & Fire', 'Earth Wind & Fire'],
      ['Fear, and Loathing in Las Vegas', 'Fear, and Loathing in Las Vegas'],
      ['TOMORROW X TOGETHER', 'TOMORROW X TOGETHER'],
    ]) {
      assert.strictEqual(cleanFields({ artist: typed }).artist, shown);
      assert.strictEqual(cleanFields({ artist: shown }).artist, shown);
    }
  });

  test('en partie : les noms se tapent avec n\'importe quel séparateur', () => {
    for (const answer of ['lil nas x feat billy ray cyrus', 'lil nas x et billy ray cyrus', 'billy ray cyrus & lil nas x', 'Billy Ray Cyrus × Lil Nas X']) {
      assert.strictEqual(foundParts('artist', answer, 'Lil Nas X × Billy Ray Cyrus').length, 2, answer);
    }
    assert.deepStrictEqual(foundParts('artist', 'lil nas x', 'Lil Nas X × Billy Ray Cyrus'), ['Lil Nas X']);
  });

  test('la banque livrée est déjà écrite ainsi', () => {
    const bank = JSON.parse(fs.readFileSync(new URL('../../data/questions.json', import.meta.url), 'utf8'));
    const others = Object.values(bank).flat().map(q => q.fields?.artist).filter(a => a && formatArtists(a) !== a);
    assert.deepStrictEqual([...new Set(others)], []);
  });
});
