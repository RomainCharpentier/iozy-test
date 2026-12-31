import { describe, test } from 'node:test';
import assert from 'node:assert';
import { artistsFor, isSongWithArtist, withArtists } from './artists.js';
import { validateFieldAnswers } from './questionFields.js';
import { createRoom, toPublicQuestion } from './room.js';
import { startGame, storeAnswer, validateAnswers } from './game.js';
import { normalizeRules, submitGuess } from './round.js';

const song = (id, artist, extra = {}) => ({ id, answer: `Titre ${id}`, category: 'chansons', mediaUrl: id, ...(artist ? { fields: { artist } } : {}), ...extra });
const BANK = [
  song('a', 'Lady Gaga, Bruno Mars'),
  song('b', 'Bigflo & Oli'),
  song('c', null),
  song('d', 'LiSA', { category: 'animes-openings' }),
  song('e', 'Squeezie, Joyca', { category: 'youtubeurs' }),
];

describe('Artistes : ce qui se joue', () => {
  test('les chansons et les YouTubeurs dont on connaît l\'artiste', () => {
    assert.deepStrictEqual(BANK.filter(isSongWithArtist).map(q => q.id), ['a', 'b', 'e']);
  });

  test('l\'artiste se demande dans ce jeu seulement, quoi que dise l\'extrait', () => {
    const old = song('z', 'Zaz', { guess: ['artist'] });
    assert.deepStrictEqual(withArtists([old], { artists: true })[0].guess, ['artist']);
    assert.ok(!('guess' in withArtists([old], { artists: false })[0]));
    assert.deepStrictEqual(old.guess, ['artist']);
  });

  test('une partie demande l\'artiste sans le montrer ; ni en « Survie », ni avec « Quatre choix »', () => {
    const start = rules => {
      const room = createRoom('ABCDEF', 'p1', 's1', 'Hugo', ['chansons'], 20);
      room.rules = normalizeRules({ artists: true, ...rules });
      return startGame(room, [BANK[0], BANK[1]], 20).questions;
    };
    for (const question of start({})) {
      assert.deepStrictEqual(question.guess, ['artist']);
      const shown = toPublicQuestion(question);
      assert.deepStrictEqual(shown.guess, ['artist']);
      assert.ok(!JSON.stringify(shown).includes(question.fields.artist));
    }
    for (const rules of [{ survival: true }, { choices: true }]) assert.ok(start(rules).every(q => !q.guess));
  });

  test('autocomplétion : un artiste par ligne, triés, dans les thèmes demandés', () => {
    assert.deepStrictEqual(artistsFor(BANK, ['chansons']), ['Bigflo & Oli', 'Bruno Mars', 'Lady Gaga']);
    assert.deepStrictEqual(artistsFor(BANK, ['animes-openings']), []);
  });
});

describe('Artistes : ce qui est juste', () => {
  const duo = 'Lady Gaga, Bruno Mars';
  const verdict = (text, expected = duo) => validateFieldAnswers({ fields: { artist: expected }, guess: ['artist'] }, { artist: text }).artist;

  test('les deux : le point, dans n\'importe quel ordre', () => {
    for (const text of ['Lady Gaga & Bruno Mars', 'Bruno Mars et Lady Gaga', 'lady gaga feat. bruno mars', 'bruno mars x lady gaga', duo]) {
      assert.strictEqual(verdict(text), true, text);
    }
  });

  test('un seul : un demi-point, même avec un nom faux à côté', () => {
    for (const text of ['bruno mars', 'Lady Gaga', 'Lady Gaga, Adele', 'Lady Gaga, Lady Gaga']) assert.strictEqual(verdict(text), 0.5, text);
  });

  test('aucun, ou plus de noms que d\'artistes : rien', () => {
    for (const text of ['Adele', '', undefined, 'Lady Gaga, Bruno Mars, Adele']) assert.strictEqual(verdict(text), false, String(text));
    assert.strictEqual(verdict('Zaz, Adele', 'Zaz'), false);
  });

  test('un groupe est un seul nom', () => {
    assert.strictEqual(verdict('Bigflo', 'Bigflo & Oli'), false);
    assert.strictEqual(verdict('bigflo et oli', 'Bigflo & Oli'), true);
    assert.strictEqual(verdict('bigflo et oli', 'Bigflo & Oli × Julien Doré'), 0.5);
    assert.strictEqual(verdict('bigflo et oli x julien dore', 'Bigflo & Oli × Julien Doré'), true);
  });

  test('les autres champs gardent leur virgule', () => {
    assert.deepStrictEqual(validateFieldAnswers({ fields: { song: 'Hello, Goodbye' }, guess: ['song'] }, { song: 'Hello' }), { song: false });
  });
});

describe('Artistes : le demi-point en partie', () => {
  const play = rules => {
    const room = createRoom('ABCDEF', 'p1', 's1', 'Hugo', ['chansons'], 20);
    room.rules = normalizeRules({ artists: true, ...rules });
    startGame(room, [BANK[0]], 20);
    room.game.startedAt = Date.now();
    return room;
  };

  test('le salon sait combien d\'artistes trouver, seulement pour un duo', () => {
    assert.strictEqual(toPublicQuestion({ ...BANK[0], guess: ['artist'] }).artists, 2);
    assert.ok(!('artists' in toPublicQuestion({ ...BANK[1], guess: ['artist'] })));
    assert.ok(!('artists' in toPublicQuestion(BANK[0])));
  });

  test('classique : le titre et un artiste sur deux font 1,5', () => {
    const room = play({});
    storeAnswer(room, 's1', 'Titre a', { artist: 'Bruno Mars' });
    assert.deepStrictEqual(validateAnswers(room).roundPoints, { p1: 1.5 });
    assert.strictEqual(room.players[0].score, 1.5);
  });

  test('rapidité : 15 points pour le premier nom, sans perdre d\'essai, 30 avec le second', () => {
    const room = play({ mode: 'speed', attempts: 1 });
    const first = submitGuess(room, 'p1', 'bruno mars', 'artist');
    assert.deepStrictEqual([first.correct, first.found, first.points, first.attemptsLeft], [true, false, 15, 1]);
    const second = submitGuess(room, 'p1', 'lady gaga', 'artist');
    assert.deepStrictEqual([second.correct, second.found, second.points], [true, true, 30]);
    assert.deepStrictEqual(validateAnswers(room).roundPoints, { p1: 30 });
  });

  test('rapidité : le même nom redonné est un essai perdu, le demi-point reste', () => {
    const room = play({ mode: 'speed', attempts: 1 });
    submitGuess(room, 'p1', 'bruno mars', 'artist');
    const again = submitGuess(room, 'p1', 'bruno mars', 'artist');
    assert.deepStrictEqual([again.correct, again.attemptsLeft, again.points], [false, 0, 15]);
    const result = validateAnswers(room);
    assert.deepStrictEqual([result.roundPoints.p1, result.validatedFields.p1.artist], [15, 0.5]);
  });
});
