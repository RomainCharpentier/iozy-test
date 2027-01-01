import { test, describe } from 'node:test';
import assert from 'node:assert';
import { startGame, validateAnswers, nextQuestion } from './game.js';
import { addPlayer, getRoomState } from './room.js';
import { normalizeRules } from './round.js';
import { applyThemePick, startThemePick } from './themePick.js';

const THEMES = ['films', 'jeux', 'series', 'disney'];
const pool = THEMES.flatMap(theme => Array.from({ length: 12 }, (_, i) => ({
  id: `${theme}${i}`, category: theme, type: 'youtube', mediaUrl: `${theme}${i}`,
  answer: `${theme} ${'abcdefghijkl'[i].repeat(4)}`,
})));

function atRound(done, { rules = {}, players = ['Lea', 'Tom'], categories = THEMES } = {}) {
  const room = { code: 'ABCDEF', teams: 0, players: [], categories, rules: normalizeRules({ lastPicks: true, ...rules }) };
  for (const name of players) addPlayer(room, name, `s-${name}`, name);
  startGame(room, pool.filter(q => categories.includes(q.category)), 20, 10);
  for (let i = 1; i < done; i++) nextQuestion(room);
  room.players.forEach((p, i) => { p.score = 5 - i; });
  room.game.startedAt = Date.now();
  validateAnswers(room);
  room.game.revealEndsAt = Date.now() + 8000;
  return room;
}

describe('Le dernier choisit', () => {
  test('avant le quatrième extrait, le dernier a trois thèmes ; le sien sort ensuite', () => {
    const room = atRound(3);
    const pick = startThemePick(room);
    assert.strictEqual(pick.playerId, 'Tom');
    assert.strictEqual(new Set(pick.themes).size, 3);
    const seen = getRoomState(room).game.themePick;
    assert.deepStrictEqual(seen.themes, pick.themes);
    assert.ok(seen.remainingMs > 0);

    const other = THEMES.find(t => !pick.themes.includes(t));
    assert.strictEqual(applyThemePick(room, other), false, 'un thème pas proposé est refusé');
    const answers = room.questions.map(q => q.answer);
    for (const theme of [pick.themes[1]]) assert.strictEqual(applyThemePick(room, theme), true);
    assert.strictEqual(applyThemePick(room, pick.themes[0]), false, 'un seul choix');
    const { currentQuestion } = nextQuestion(room);
    assert.strictEqual(currentQuestion.category, pick.themes[1]);
    assert.ok(!answers.includes(currentQuestion.answer), 'un extrait que la partie n’avait pas tiré');
    assert.ok(currentQuestion.startFraction >= 0);
    assert.strictEqual(getRoomState(room).game.themePick, undefined);
  });

  test('sans réponse, l’un des trois au hasard', () => {
    const room = atRound(6);
    const { themes } = startThemePick(room);
    assert.strictEqual(applyThemePick(room), true);
    assert.ok(themes.includes(nextQuestion(room).currentQuestion.category));
  });

  test('tous les extraits déjà tirés : celui du thème avance, rien ne se perd', () => {
    const room = atRound(3, { rules: { survival: true } });
    room.questionPool = room.questions.slice();
    const ids = room.questions.map(q => q.id).sort();
    const { themes } = startThemePick(room);
    assert.strictEqual(applyThemePick(room, themes[0]), true);
    assert.deepStrictEqual(room.questions.map(q => q.id).sort(), ids);
    assert.strictEqual(nextQuestion(room).currentQuestion.category, themes[0]);
  });

  test('« Survie » : un éliminé ne choisit pas', () => {
    const room = atRound(3, { rules: { survival: true }, players: ['Lea', 'Zoe', 'Tom'] });
    Object.assign(room.players[0], { lives: 3 });
    Object.assign(room.players[1], { lives: 1 });
    Object.assign(room.players[2], { lives: 0 });
    assert.strictEqual(startThemePick(room).playerId, 'Zoe');
  });

  test('« Survie » : les joueurs encore debout sont tous absents, personne ne choisit', () => {
    const room = atRound(3, { rules: { survival: true }, players: ['Lea', 'Zoe', 'Tom', 'Max'] });
    room.players.forEach((p, i) => Object.assign(p, { lives: i < 2 ? 2 : 0, connected: i >= 2 }));
    assert.strictEqual(startThemePick(room), null);
  });

  test('la manche spéciale de la place reste, et les quatre titres suivent', () => {
    const room = atRound(3, { rules: { choices: true } });
    room.questions[3].variant = 'tempo';
    startThemePick(room);
    applyThemePick(room);
    assert.strictEqual(room.questions[3].variant, 'tempo');
    assert.ok([0.5, 2].includes(room.questions[3].rate));
    assert.ok(room.questions[3].choices.includes(room.questions[3].answer));
  });

  test('pas de choix : autre extrait, règle coupée, seul, un seul thème, avant la révélation', () => {
    assert.strictEqual(startThemePick(atRound(2)), null);
    assert.strictEqual(startThemePick(atRound(3, { rules: { lastPicks: false } })), null);
    assert.strictEqual(startThemePick(atRound(3, { players: ['Lea'] })), null);
    assert.strictEqual(startThemePick(atRound(3, { categories: ['films'] })), null);
    const early = atRound(3);
    early.game.validatedAnswers = {};
    assert.strictEqual(startThemePick(early), null);
  });
});
