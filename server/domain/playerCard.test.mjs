import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPlayerCard, topThemes, versusOf } from './playerCard.js';
import { accountKeyOf } from './identity.js';

test('topThemes : les deux thèmes les plus trouvés', () => {
  assert.deepEqual(topThemes({ films: 3, animes: 9, jeux: 5 }), [{ id: 'animes', found: 9 }, { id: 'jeux', found: 5 }]);
  assert.deepEqual(topThemes(undefined), []);
});

test('versusOf : parties ensemble, égalité pour personne', () => {
  const evening = {
    participants: [{ key: 'a', accountKey: accountKeyOf('lea') }, { key: 'b', accountKey: accountKeyOf('rom') }, { key: 'c' }],
    games: [
      { ranking: [{ participant: 'a', rank: 1 }, { participant: 'b', rank: 2 }] },
      { ranking: [{ participant: 'b', rank: 1 }, { participant: 'a', rank: 3 }] },
      { ranking: [{ participant: 'a', rank: 1 }, { participant: 'b', rank: 1 }] },
      { ranking: [{ participant: 'a', rank: 1 }, { participant: 'c', rank: 2 }] },
    ],
  };
  assert.deepEqual(versusOf([evening], 'lea', 'rom'), { me: 1, them: 1, games: 3 });
  assert.equal(versusOf([evening], 'lea', 'zoe'), null);
  assert.equal(versusOf([evening], 'lea', 'lea'), null);
  assert.equal(versusOf([evening], null, 'rom'), null);
});

test('toPlayerCard : niveau, chiffres, trois derniers succès, jamais l’id', () => {
  const card = toPlayerCard(
    { id: 'p1', name: 'Romain', look: { bg: 'cyan' }, accountId: 'secret' },
    { id: 'secret', progress: { xp: 350, games: 12, wins: 4, bestMs: 1100, foundByCategory: { jeux: 30, films: 8 },
      achievements: { 'premiere-partie': '2026-12-01', 'dans-le-mille': '2026-12-02', habitue: '2026-12-10', champion: '2026-12-05' } } },
  );
  assert.equal(card.level, 3);
  assert.deepEqual(card.stats, { games: 12, wins: 4, bestMs: 1100 });
  assert.deepEqual(card.themes.map(t => t.id), ['jeux', 'films']);
  assert.deepEqual(card.achievements, ['Habitué', 'Champion', 'Dans le mille']);
  assert.equal(JSON.stringify(card).includes('secret'), false);
});
