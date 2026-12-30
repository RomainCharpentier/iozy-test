import { describe, test } from 'node:test';
import assert from 'node:assert';
import { artistsFor, isSongWithArtist, withArtists } from './artists.js';
import { matchesField } from './questionFields.js';
import { createRoom, toPublicQuestion } from './room.js';
import { startGame } from './game.js';
import { normalizeRules } from './round.js';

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
  test('un des deux suffit, les deux aussi, dans n\'importe quel ordre', () => {
    for (const text of ['bruno mars', 'Lady Gaga', 'Lady Gaga & Bruno Mars', 'Bruno Mars et Lady Gaga', 'lady gaga feat. bruno mars', duo]) {
      assert.ok(matchesField('artist', text, duo), text);
    }
  });

  test('un nom faux à côté du bon, rien ou la moitié d\'un groupe : refusé', () => {
    for (const text of ['Lady Gaga, Adele', 'Adele', '', undefined]) assert.ok(!matchesField('artist', text, duo), String(text));
    assert.ok(!matchesField('artist', 'Bigflo', 'Bigflo & Oli'));
    assert.ok(matchesField('artist', 'bigflo et oli', 'Bigflo & Oli'));
  });

  test('les autres champs gardent leur virgule', () => {
    assert.ok(!matchesField('song', 'Hello', 'Hello, Goodbye'));
  });
});
