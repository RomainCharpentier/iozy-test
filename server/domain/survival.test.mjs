import { test, describe } from 'node:test';
import assert from 'node:assert';
import { restartGame, startGame, storeAnswer, validateAnswers, nextQuestion } from './game.js';
import { addPlayer, toPublicPlayer, getRoomState } from './room.js';
import { normalizeRules, submitGuess, everyoneDone } from './round.js';
import { LIVES } from './survival.js';

const pool = Array.from({ length: 60 }, (_, i) => ({
  id: `q${i}`, category: 'films', type: 'audio', mediaUrl: `m${i}`, answer: `Titre numero ${'abcdefghij'[i % 10]}${'klmnop'[Math.floor(i / 10)]}`,
  fields: { artist: 'X' }, guess: ['artist'],
}));

function play(names, rules = {}, count = 10) {
  const room = { code: 'ABCDEF', teams: 0, players: [], rules: normalizeRules({ survival: true, ...rules }) };
  for (const name of names) addPlayer(room, name, `s-${name}`, name);
  startGame(room, pool, 20, count);
  return room;
}

/** Un extrait : ceux de `found` trouvent, puis on passe au suivant */
function round(room, found) {
  room.game.startedAt = Date.now();
  const { answer } = room.questions[room.currentQuestionIndex];
  for (const id of found) {
    if (room.rules.mode === 'speed') submitGuess(room, id, answer);
    else storeAnswer(room, id, answer);
  }
  const result = validateAnswers(room);
  return { result, next: nextQuestion(room) };
}

const of = (room, id) => room.players.find(p => p.id === id);

describe('Survie', () => {
  for (const mode of ['classic', 'speed']) {
    test(`${mode} : trois vies, l'éliminé ne marque plus, fin au dernier debout`, () => {
      const room = play(['Lea', 'Tom', 'Zoe'], { mode });
      assert.strictEqual(room.questions.length, 40);
      assert.ok(room.questions.every(q => q.guess === undefined));
      assert.ok(room.players.every(p => p.lives === LIVES));
      for (let i = 0; i < 3; i++) assert.strictEqual(round(room, ['Lea', 'Zoe']).next.isFinished, false);
      assert.strictEqual(of(room, 'Tom').lives, 0);
      assert.strictEqual(of(room, 'Tom').outAt, 3);
      const { result } = round(room, ['Lea', 'Tom']);
      assert.strictEqual(result.roundPoints, undefined);
      assert.strictEqual(of(room, 'Tom').score, 0);
      round(room, ['Lea']);
      const last = round(room, ['Lea']);
      assert.strictEqual(last.next.isFinished, true);
      assert.deepStrictEqual(last.next.players.map(p => [p.id, p.score]), [['Lea', 6], ['Zoe', 3], ['Tom', 0]]);
      assert.strictEqual(room.lastRecap.totalQuestions, 6);
      assert.strictEqual(room.lastRecap.rounds.length, 6);
    });
  }

  test('seul : jusqu’à sa dernière vie', () => {
    const room = play(['Lea']);
    assert.strictEqual(round(room, []).next.isFinished, false);
    assert.strictEqual(round(room, []).next.isFinished, false);
    assert.strictEqual(round(room, []).next.isFinished, true);
  });

  test('un arrivant prend le niveau du plus mal en point ; un éliminé qui revient le reste', () => {
    const room = play(['Lea', 'Tom', 'Zoe']);
    for (let i = 0; i < 2; i++) round(room, ['Lea', 'Zoe']);
    addPlayer(room, 'Max', 's-Max', 'Max');
    assert.deepStrictEqual([of(room, 'Max').lives, of(room, 'Max').score], [1, 0]);
    round(room, ['Lea', 'Zoe']);
    assert.strictEqual(of(room, 'Tom').lives, 0);
    room.players = room.players.filter(p => p.id !== 'Tom');
    addPlayer(room, 'Tom', 's2', 'Tom');
    assert.deepStrictEqual([of(room, 'Tom').lives, of(room, 'Tom').outAt], [0, 3]);
  });

  test('le dernier éliminé s’en va : la partie s’arrête quand même', () => {
    const room = play(['Lea', 'Tom']);
    for (let i = 0; i < 2; i++) round(room, ['Lea']);
    room.game.startedAt = Date.now();
    storeAnswer(room, 'Lea', room.questions[2].answer);
    validateAnswers(room);
    room.players = room.players.filter(p => p.id !== 'Tom');
    assert.strictEqual(nextQuestion(room).isFinished, true);
  });

  test('l’extrait en cours ne coûte rien à un arrivant, le suivant si', () => {
    const room = play(['Lea', 'Tom']);
    round(room, ['Lea', 'Tom']);
    room.game.startedAt = Date.now();
    addPlayer(room, 'Max', 's-Max', 'Max');
    round(room, ['Lea', 'Tom']);
    assert.strictEqual(of(room, 'Max').lives, 3);
    round(room, ['Lea', 'Tom']);
    assert.deepStrictEqual([of(room, 'Max').lives, of(room, 'Max').lostAt], [2, 3]);
  });

  test('partir puis revenir ne protège pas ses vies', () => {
    const room = play(['Lea', 'Tom', 'Zoe']);
    round(room, ['Lea', 'Tom', 'Zoe']);
    room.players = room.players.filter(p => p.id !== 'Tom');
    round(room, ['Lea', 'Zoe']);
    addPlayer(room, 'Tom', 's2', 'Tom');
    assert.deepStrictEqual([of(room, 'Tom').lives, of(room, 'Tom').lostAt, of(room, 'Tom').score], [2, 2, 1]);
  });

  test('« Rejouer » suit les réglages du moment', () => {
    const room = play(['Lea', 'Tom']);
    room.rules = { ...room.rules, survival: false };
    assert.strictEqual(restartGame(room).questions.length, 10);
    room.rules = { ...room.rules, survival: true };
    assert.strictEqual(restartGame(room).questions.length, 40);
  });

  test('à la rapidité, on n’attend pas un éliminé et aucun point n’est annoncé', () => {
    const room = play(['Lea', 'Tom', 'Zoe'], { mode: 'speed' });
    for (let i = 0; i < 3; i++) round(room, ['Lea', 'Zoe']);
    room.game.startedAt = Date.now();
    const { answer } = room.questions[3];
    assert.strictEqual(submitGuess(room, 'Lea', answer).points, undefined);
    submitGuess(room, 'Zoe', answer);
    assert.strictEqual(everyoneDone(room), true);
  });

  test('avec des équipes, ou sans la règle : pas de vies', () => {
    for (const [survival, teams] of [[true, 2], [false, 0]]) {
      const room = { code: 'ABCDEF', teams, players: [], rules: normalizeRules({ survival }) };
      addPlayer(room, 'Lea', 's', 'Lea');
      startGame(room, pool, 20, 10);
      assert.strictEqual(room.questions.length, 10);
      assert.strictEqual(toPublicPlayer(room.players[0]).lives, null);
      assert.strictEqual(getRoomState(room).players[0].outAt, null);
    }
  });
});
