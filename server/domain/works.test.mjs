import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asKnownWork, knownTitles, shareWork, unifyWorks } from './works.js';

const q = (id, category, answer, extra = {}) => ({ id, category, answer, ...extra });
const op = (id, extra) => q(id, 'animes-openings', 'One Piece', extra);
const ed = (id, extra) => q(id, 'animes-endings', 'One Piece', extra);
const shared = ({ id, aliases, hint }) => ({ id, aliases, hint });

test('un titre ou un indice changé vaut pour tous les sons de l’anime, dessins animés compris', () => {
  const old = { aliases: ['OP'], hint: 'Pirates' };
  const bank = { a: [op('1', old)], b: [ed('2', old)], c: [q('3', 'dessins-animes', 'one piece', old)], d: [q('4', 'animes-openings', 'Bleach', old)] };
  const { question, siblings } = shareWork(bank, op('1', { aliases: ['OP', 'Wan Pisu'], hint: 'Chapeau de paille' }), bank.a[0]);
  assert.deepEqual(question.aliases, ['OP', 'Wan Pisu']);
  assert.deepEqual(siblings.map(shared), ['2', '3'].map(id => ({ id, aliases: ['OP', 'Wan Pisu'], hint: 'Chapeau de paille' })));
});

test('la série en prises de vues réelles n’est pas l’anime du même nom', () => {
  const bank = { a: [op('1')], s: [q('2', 'series', 'One Piece', { hint: 'Netflix' })] };
  assert.deepEqual(shareWork(bank, op('1', { hint: 'Pirates' }), bank.a[0]).siblings, []);
});

test('un titre ou un indice retiré part de tous les sons', () => {
  const bank = { a: [op('1', { aliases: ['OP'], hint: 'x' }), op('2', { aliases: ['OP'], hint: 'x' })] };
  assert.deepEqual(shareWork(bank, op('1'), bank.a[0]).siblings, [op('2')]);
});

test('une autre correction ne touche pas les autres sons', () => {
  const bank = { a: [op('1', { hint: 'x' }), op('2', { hint: 'y' })] };
  assert.deepEqual(shareWork(bank, op('1', { hint: 'x', startTime: 4 }), bank.a[0]).siblings, []);
});

test('un son qui change de réponse prend les titres de sa nouvelle œuvre, sans lui donner les siens', () => {
  const bank = { a: [q('1', 'animes-openings', 'Bleach', { aliases: ['Burichi'], hint: 'Shinigami' }), op('2', { aliases: ['OP'], hint: 'Pirates' })] };
  const { question, siblings } = shareWork(bank, op('1', { aliases: ['Burichi'], hint: 'Shinigami' }), bank.a[0]);
  assert.deepEqual(shared(question), { id: '1', aliases: ['OP'], hint: 'Pirates' });
  assert.deepEqual(siblings, []);
});

test('un nouveau son prend les titres de l’œuvre et y ajoute les siens', () => {
  const bank = { a: [op('2', { aliases: ['OP'], hint: 'Pirates' })] };
  const { question, siblings } = shareWork(bank, op('1', { aliases: ['Wan Pisu'] }));
  assert.deepEqual(shared(question), { id: '1', aliases: ['OP', 'Wan Pisu'], hint: 'Pirates' });
  assert.deepEqual(siblings.map(shared), [{ id: '2', aliases: ['OP', 'Wan Pisu'], hint: 'Pirates' }]);
});

test('un film partage ses titres, pas son indice ; une chanson ne partage rien', () => {
  const lion = (id, extra) => q(id, 'disney', 'Le Roi Lion', extra);
  const bank = { disney: [lion('1', { hint: 'Hakuna Matata' }), lion('2', { hint: 'Soyez prêtes' })], chansons: [q('3', 'chansons', 'Hello'), q('4', 'chansons', 'Hello')] };
  const { siblings } = shareWork(bank, lion('1', { hint: 'Savane', aliases: ['The Lion King'] }), bank.disney[0]);
  assert.deepEqual(siblings, [lion('2', { hint: 'Soyez prêtes', aliases: ['The Lion King'] })]);
  assert.deepEqual(shareWork(bank, q('3', 'chansons', 'Hello', { aliases: ['Salut'] }), bank.chansons[0]).siblings, []);
});

test('unifyWorks met les sons d’une œuvre d’accord et laisse les autres tels quels', () => {
  const alone = q('9', 'jeux', 'Tetris', { aliases: ['Tetris', ' x '] });
  const bank = { a: [op('1', { hint: 'Pirates', aliases: ['OP'] }), op('2', { hint: 'Pirates' })], b: [ed('3', { hint: 'Bande originale', aliases: ['Wan Pisu'] })], jeux: [alone] };
  const united = unifyWorks(bank);
  assert.deepEqual([...united.a, ...united.b].map(shared), ['1', '2', '3'].map(id => ({ id, aliases: ['OP', 'Wan Pisu'], hint: 'Pirates' })));
  assert.equal(united.jeux[0], alone);
  assert.deepEqual(unifyWorks(united), united);
});

test('une proposition prend le titre, les titres acceptés et l’indice de l’œuvre de la banque', () => {
  const bank = {
    'animes-openings': [
      q('1', 'animes-openings', 'Katekyo Hitman Reborn!', { aliases: ['Reborn'], hint: 'Mafia' }),
      q('2', 'animes-openings', "L'Attaque des Titans", { aliases: ['SNK'], hint: 'Murs et géants' }),
      q('3', 'animes-openings', 'Fullmetal Alchemist', { hint: 'Alchimie' }),
      op('4'),
    ],
    films: [q('5', 'films', 'Shrek 2', { aliases: ['Shrek'], hint: 'Ogre' })],
    chansons: [q('6', 'chansons', 'Hello', { aliases: ['Allo'] })],
  };
  const named = (answer, theme, aliases, kept) => asKnownWork(bank, { answer, aliases, hint: 'IA', source: 'IA' }, [theme], kept);
  const titan = { answer: "L'Attaque des Titans", aliases: ['SNK'], hint: 'Murs et géants', source: 'IA' };
  assert.deepEqual(named("L’attaque des titans", 'animes-endings', ['AoT']), titan);
  assert.deepEqual(named('Attack on Titan', 'dessins-animes', ["L'Attaque des Titans"]), titan, 'reconnue à ses autres titres');
  assert.equal(named('REBORN!', 'animes-endings').answer, 'Katekyo Hitman Reborn!');
  assert.equal(named('REBORN!', 'films').answer, 'REBORN!', 'autre genre');
  assert.equal(named('REBORN!', 'animes-endings', [], 'Reborn!').answer, 'REBORN!', 'réponse déjà retenue');
  assert.deepEqual(named('One Piece', 'animes-endings', ['OP']).aliases, ['OP'], 'œuvre encore sans autre titre');
  assert.equal(named('Shrek', 'films').answer, 'Shrek', 'pas celui d’une suite');
  assert.equal(named('Fullmetal Alchemist: Brotherhood', 'animes-openings', ['Fullmetal Alchemist']).answer, 'Fullmetal Alchemist: Brotherhood');
  assert.equal(named('Shrek 2', 'disney').hint, 'IA', 'l’indice d’un film dit la chanson');
  assert.equal(named('Hello', 'chansons', ['Coucou']).aliases[0], 'Coucou');
  assert.deepEqual(knownTitles(bank, ['films']), ['Shrek 2']);
  assert.deepEqual(knownTitles(bank, ['chansons']), []);
  assert.equal(knownTitles(bank, []).length, 5);
});
