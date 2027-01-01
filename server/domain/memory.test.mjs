/**
 * Phase 7 « La mémoire » (domaine pur) : identité, soirées enregistrées (N-02),
 * difficulté des extraits (D-02), tirage par difficulté.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert';
import { isValidDeviceSecret, isOptionalDeviceSecret, deviceKeyOf, accountKeyOf } from './identity.js';
import {
  defaultEveningTitle,
  normalizeEveningTitle,
  competitionRanking,
  buildGameRecord,
  applyGameToEvening,
  eveningStandings,
  toPublicEvening,
  toEveningSummary,
  findMe,
  eraseFromEvening,
  isExpired,
  ERASED_NAME,
} from './evening.js';
import { difficultyOf, difficultyRanks, rankOf, applyGameToStats } from './difficulty.js';
import { drawQuestions } from './questionDraw.js';
import { DEFAULT_AVATAR } from './room.js';

const SECRET = 'appareil-de-test-0001';

describe('Identité (phase 7)', () => {
  test('secret d’appareil : 16 à 128 caractères [A-Za-z0-9_-]', () => {
    assert.ok(isValidDeviceSecret('a'.repeat(16)));
    assert.ok(isValidDeviceSecret('A_b-' + 'x'.repeat(124)));
    assert.ok(!isValidDeviceSecret('a'.repeat(15)));
    assert.ok(!isValidDeviceSecret('a'.repeat(129)));
    assert.ok(!isValidDeviceSecret('abc def ghi jkl mno'));
    assert.ok(!isValidDeviceSecret(1234567890123456));
    assert.ok(isOptionalDeviceSecret(undefined) && isOptionalDeviceSecret(null));
    assert.ok(!isOptionalDeviceSecret('court'));
  });

  test('empreintes : sha256 préfixé, stables, jamais le secret ni l’id', () => {
    const key = deviceKeyOf(SECRET);
    assert.match(key, /^[0-9a-f]{64}$/);
    assert.strictEqual(key, deviceKeyOf(SECRET));
    assert.notStrictEqual(key, deviceKeyOf('autre-appareil-0002'));
    assert.strictEqual(deviceKeyOf('court'), null);
    // Un id de compte égal au secret ne donne pas la même empreinte (préfixes différents)
    assert.notStrictEqual(accountKeyOf(SECRET), key);
    assert.strictEqual(accountKeyOf(null), null);
  });
});

const LOOK = { bg: 'rose', frame: 'or', title: null, chibi: { avatar: 'pulsar', palette: 'origin' } };

/** Un salon après une partie de deux extraits : Paul trouve le 1, Léa rien, Hugo anime */
function finishedRoom({ mode = 'speed' } = {}) {
  return {
    code: 'ABCDEF',
    createdAt: Date.parse('2026-12-04T19:30:00Z'),
    rules: { mode },
    categories: ['anime'],
    players: [
      { id: 'p-hugo', name: 'Hugo', avatar: '🎤', score: 0, isAnimator: true, deviceKey: 'dk-hugo' },
      { id: 'p-paul', name: 'Paul', avatar: '🦊', score: 120, deviceKey: 'dk-paul', accountKey: 'ak-paul', look: LOOK },
      { id: 'p-lea', name: 'Léa', score: 0 },
    ],
    questions: [
      { id: 'q1', answer: 'Naruto', category: ['anime'], mediaUrl: 'https://youtu.be/aaaaaaaaaaa' },
      { answer: 'Bleach', category: 'anime', mediaUrl: 'https://youtu.be/bbbbbbbbbbb' },
    ],
    roundHistory: [
      {
        questionIndex: 1, found: [], foundAt: {}, roundPoints: {},
        answers: { 'p-lea': 'Une réponse fausse' }, scores: {},
      },
      {
        questionIndex: 0, found: ['p-paul', 'p-hugo'], foundAt: { 'p-paul': 2500, 'p-hugo': 100 }, roundPoints: { 'p-paul': 120 },
        answers: { 'p-paul': 'naruto', 'p-lea': 'One Piece' }, scores: {},
      },
    ],
  };
}

describe('Soirées enregistrées (N-02)', () => {
  test('titre par défaut : date en français, heure de Paris, « 1er »', () => {
    assert.strictEqual(defaultEveningTitle('2026-12-04T20:00:00Z'), 'Soirée du 4 décembre');
    // 23 h 30 UTC le 31 décembre = 1er janvier à Paris
    assert.strictEqual(defaultEveningTitle('2026-12-31T23:30:00Z'), 'Soirée du 1er janvier');
  });

  test('titre saisi : 1 à 60 caractères après trim', () => {
    assert.strictEqual(normalizeEveningTitle('  Noël  '), 'Noël');
    assert.strictEqual(normalizeEveningTitle('   '), null);
    assert.strictEqual(normalizeEveningTitle('x'.repeat(61)), null);
    assert.strictEqual(normalizeEveningTitle('x'.repeat(60)), 'x'.repeat(60));
    assert.strictEqual(normalizeEveningTitle(12), null);
  });

  test('rang de compétition : égalités au même rang', () => {
    const ranked = competitionRanking([{ id: 'a', score: 5 }, { id: 'b', score: 9 }, { id: 'c', score: 5 }, { id: 'd', score: 1 }]);
    assert.deepStrictEqual(ranked.map(r => [r.id, r.rank]), [['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  });

  test('une partie : classement sans l’animateur, extraits joués, jamais une réponse fausse', () => {
    const room = finishedRoom();
    const { participants, game, stats } = buildGameRecord(room, '2026-12-04T21:00:00.000Z');
    const keys = room.eveningParticipantKeys;
    assert.strictEqual(participants.length, 3, 'l’animateur reste un participant (il retrouve la soirée)');
    assert.strictEqual(participants.find(p => p.key === keys['p-lea']).avatar, DEFAULT_AVATAR);
    assert.deepStrictEqual(game.ranking, [
      { participant: keys['p-paul'], score: 120, rank: 1 },
      { participant: keys['p-lea'], score: 0, rank: 2 },
    ]);
    assert.strictEqual(game.mode, 'speed');
    assert.deepStrictEqual(game.source, { categories: ['anime'] });
    assert.strictEqual(game.questionCount, 2);
    assert.deepStrictEqual(game.extracts, [
      { questionKey: 'q1', answer: 'Naruto', category: ['anime'], foundBy: [keys['p-paul']], fastest: { participant: keys['p-paul'], ms: 2500 } },
      { questionKey: 'https://youtu.be/bbbbbbbbbbb', answer: 'Bleach', category: 'anime', foundBy: [], fastest: null },
    ]);
    const text = JSON.stringify({ participants, game, stats });
    assert.ok(!text.includes('Une réponse fausse') && !text.includes('One Piece'));
    assert.deepStrictEqual(stats[0], { questionKey: 'q1', players: 2, found: 1, foundMs: [2500] });

    // Même joueur, même clé à la partie suivante
    room.rules = { mode: 'classic' };
    const again = buildGameRecord(room, '2026-12-04T22:00:00.000Z');
    assert.strictEqual(again.participants[1].key, keys['p-paul']);
    assert.deepStrictEqual(again.game.source, { categories: ['anime'] });
    assert.strictEqual(again.game.mode, 'classic');
    assert.strictEqual(again.game.rules.survival, false);
    room.rules = { mode: 'classic', survival: true };
    assert.strictEqual(buildGameRecord(room, '2026-12-04T23:00:00.000Z').game.rules.survival, true);
  });

  test('difficulté : un absent et un arrivant ne comptent pas dans les extraits qu’ils n’ont pas joués', () => {
    const room = finishedRoom();
    room.roundHistory[1].seated = ['p-paul'];
    assert.strictEqual(buildGameRecord(room, '2026-12-04T21:00:00.000Z').stats[0].players, 1);
  });

  test('cumul, fiche publique sans clé secrète, résumé, effacement', () => {
    const room = finishedRoom();
    const first = buildGameRecord(room, '2026-12-04T21:00:00.000Z');
    let evening = applyGameToEvening(null, { id: 'ev1', roomCode: room.code, startedAt: '2026-12-04T19:30:00.000Z', ...first });
    assert.strictEqual(evening.title, 'Soirée du 4 décembre');
    room.players[1].score = 0;
    room.players[2].score = 50;
    room.players[2].name = 'Léa B.';
    const second = buildGameRecord(room, '2026-12-04T22:00:00.000Z');
    evening = applyGameToEvening(evening, { id: 'ev1', roomCode: room.code, startedAt: 'ignoré', ...second });
    assert.strictEqual(evening.games.length, 2);
    assert.strictEqual(evening.participants.length, 3);
    assert.strictEqual(evening.updatedAt, '2026-12-04T22:00:00.000Z');
    assert.strictEqual(evening.participants[2].name, 'Léa B.');

    const standings = eveningStandings(evening);
    assert.deepStrictEqual(standings.map(s => [s.name, s.points, s.wins, s.games]), [['Paul', 120, 1, 2], ['Léa B.', 50, 1, 2]]);

    const pub = toPublicEvening(evening);
    const text = JSON.stringify(pub);
    for (const secret of ['dk-paul', 'ak-paul', 'dk-hugo', 'deviceKey', 'accountKey', 'questionKey']) {
      assert.ok(!text.includes(secret), `${secret} ne sort pas`);
    }
    assert.deepStrictEqual(Object.keys(pub.games[0].extracts[0]).sort(), ['answer', 'category', 'fastest', 'foundBy']);

    const me = findMe(evening, { deviceKey: 'dk-hugo' });
    assert.strictEqual(me.name, 'Hugo');
    assert.strictEqual(findMe(evening, { accountKey: 'ak-paul' }).name, 'Paul');
    assert.strictEqual(findMe(evening, {}), null);
    assert.deepStrictEqual(toEveningSummary(evening, me), {
      id: 'ev1', title: 'Soirée du 4 décembre', startedAt: '2026-12-04T19:30:00.000Z', updatedAt: '2026-12-04T22:00:00.000Z',
      games: 2, players: 3, winner: { name: 'Paul', avatar: '🦊' }, faces: [LOOK, null],
      me: { key: me.key, name: 'Hugo', rank: null, won: false },
    });
    const paulLine = toEveningSummary(evening, findMe(evening, { accountKey: 'ak-paul' })).me;
    assert.deepStrictEqual([paulLine.rank, paulLine.won], [1, true]);
    assert.deepStrictEqual(pub.standings.map(s => s.look), [LOOK, null], 'sans compte : l’« Invité »');

    const { evening: erased, changed } = eraseFromEvening(evening, { accountKey: 'ak-paul' });
    assert.ok(changed);
    const paul = erased.participants[1];
    assert.deepStrictEqual(paul, { key: paul.key, name: ERASED_NAME, avatar: DEFAULT_AVATAR, erased: true });
    assert.strictEqual(eveningStandings(erased)[0].name, ERASED_NAME, 'les scores restent');
    assert.strictEqual(eveningStandings(erased)[0].points, 120);
    assert.strictEqual(toPublicEvening(erased).participants[1].look, null, 'son visage part aussi');
    assert.strictEqual(findMe(erased, { deviceKey: 'dk-paul' }), null, 'plus retrouvable');

    // Un effacé le reste même si le salon renvoie son nom
    const third = buildGameRecord(room, '2026-12-04T23:00:00.000Z');
    const after = applyGameToEvening(erased, { id: 'ev1', roomCode: room.code, startedAt: '', ...third });
    assert.strictEqual(after.participants[1].name, ERASED_NAME);
    assert.ok(!('deviceKey' in after.participants[1]));
  });

  test('sans points, pas de gagnant ; conservation', () => {
    const room = finishedRoom();
    room.players.forEach(p => { p.score = 0; });
    const record = buildGameRecord(room, '2026-12-04T21:00:00.000Z');
    const evening = applyGameToEvening(null, { id: 'ev', roomCode: 'X', startedAt: '2026-12-04T19:00:00.000Z', ...record });
    assert.strictEqual(toEveningSummary(evening, evening.participants[0]).winner, null);
    assert.strictEqual(toEveningSummary(evening, evening.participants[1]).me.won, false);
    assert.strictEqual(toEveningSummary(evening, evening.participants[1]).me.rank, null, 'personne n’a marqué : pas de premier');
    assert.strictEqual(eveningStandings(evening)[0].wins, 0, 'un score nul n’est pas une victoire');
    const now = Date.parse('2026-12-10T00:00:00Z');
    assert.ok(!isExpired(evening, now, 365));
    assert.ok(isExpired(evening, now, 5));
    assert.ok(isExpired({ updatedAt: 'n’importe quoi' }, now, 365));
  });
});

describe('Difficulté des extraits (D-02)', () => {
  test('label null sous 5 joueurs, puis facile / moyen / expert', () => {
    assert.deepStrictEqual(difficultyOf(undefined), { plays: 0, rate: null, avgMs: null, label: null, flags: [] });
    assert.strictEqual(difficultyOf({ plays: 1, players: 4, found: 4 }).label, null);
    assert.strictEqual(difficultyOf({ plays: 1, players: 5, found: 3 }).label, 'facile');
    assert.strictEqual(difficultyOf({ plays: 1, players: 5, found: 2 }).label, 'moyen');
    assert.strictEqual(difficultyOf({ plays: 1, players: 10, found: 3 }).label, 'expert');
    const stat = difficultyOf({ plays: 2, players: 8, found: 4, foundMsTotal: 9000, foundTimed: 3 });
    assert.strictEqual(stat.rate, 0.5);
    assert.strictEqual(stat.avgMs, 3000);
  });

  test('drapeaux : trop facile, introuvable', () => {
    assert.deepStrictEqual(difficultyOf({ plays: 3, players: 6, found: 6, foundMsTotal: 12000, foundTimed: 6 }).flags, ['trop-facile']);
    assert.deepStrictEqual(difficultyOf({ plays: 2, players: 6, found: 6, foundMsTotal: 12000, foundTimed: 6 }).flags, []);
    assert.deepStrictEqual(difficultyOf({ plays: 3, players: 6, found: 6, foundMsTotal: 30000, foundTimed: 6 }).flags, []);
    assert.deepStrictEqual(difficultyOf({ plays: 5, players: 10, found: 0 }).flags, ['introuvable']);
    assert.deepStrictEqual(difficultyOf({ plays: 4, players: 10, found: 0 }).flags, []);
  });

  test('cumul des statistiques d’une partie', () => {
    let stats = applyGameToStats({}, [{ questionKey: 'q1', players: 3, found: 2, foundMs: [1000, 2000] }], 'T1');
    stats = applyGameToStats(stats, [{ questionKey: 'q1', players: 2, found: 0, foundMs: [] }, { questionKey: 'q2', players: 2, found: 1, foundMs: [] }], 'T2');
    assert.deepStrictEqual(stats, {
      q1: { plays: 2, players: 5, found: 2, foundMsTotal: 3000, foundTimed: 2, lastPlayedAt: 'T2' },
      q2: { plays: 1, players: 2, found: 1, foundMsTotal: 0, foundTimed: 0, lastPlayedAt: 'T2' },
    });
  });

  test('rangs de tirage : voulu, pas classé, les autres ; mixed = rien', () => {
    const stats = {
      easy: { plays: 1, players: 5, found: 5 },
      hard: { plays: 1, players: 5, found: 0 },
      mid: { plays: 1, players: 10, found: 5 },
      new: { plays: 1, players: 2, found: 0 },
    };
    assert.strictEqual(difficultyRanks(stats, 'mixed'), null);
    const easy = difficultyRanks(stats, 'easy');
    assert.deepStrictEqual([rankOf(easy, 'easy'), rankOf(easy, 'new'), rankOf(easy, 'absent'), rankOf(easy, 'hard'), rankOf(easy, 'mid')], [0, 1, 1, 2, 2]);
    const expert = difficultyRanks(stats, 'expert');
    assert.deepStrictEqual([rankOf(expert, 'hard'), rankOf(expert, 'easy')], [0, 2]);
  });

  test('tirage par rang : d’abord le niveau voulu, complété sans échouer', () => {
    const pool = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id }));
    const rank = { a: 2, b: 0, c: 1, d: 0, e: 2, f: 1 };
    const priority = q => rank[q.id];
    for (let i = 0; i < 20; i++) {
      assert.deepStrictEqual(drawQuestions(pool, 2, { priority }).map(q => q.id).sort(), ['b', 'd']);
      const four = drawQuestions(pool, 4, { priority }).map(q => q.id).sort();
      assert.deepStrictEqual(four, ['b', 'c', 'd', 'f']);
      assert.strictEqual(drawQuestions(pool, 10, { priority }).length, 6);
    }
    // À rang égal, les extraits pas encore joués passent d'abord
    const picked = drawQuestions(pool, 1, { priority, previous: [{ id: 'b' }] }).map(q => q.id);
    assert.deepStrictEqual(picked, ['d']);
  });
});
