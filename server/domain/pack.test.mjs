import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  validatePack,
  isValidPackIds,
  resolveQuestionIds,
  publicPacks,
  buildPackPool,
  packLabels,
  PACK_LIMITS
} from './pack.js';
import { playableQuestions } from './bank.js';

const BANK = {
  anime: [
    { id: 'q1', category: ['anime'], mediaUrl: 'https://youtu.be/aaaaaaaaaaa', answer: 'Naruto' },
    { id: 'q2', category: ['anime', 'musique'], mediaUrl: 'https://youtu.be/bbbbbbbbbbb', answer: 'Bleach' },
    { category: ['anime'], mediaUrl: 'https://youtu.be/legacy00001', answer: 'Ancienne' }
  ],
  musique: [
    { id: 'q2', category: ['anime', 'musique'], mediaUrl: 'https://youtu.be/bbbbbbbbbbb', answer: 'Bleach' },
    { id: 'q3', category: ['musique'], mediaUrl: 'https://youtu.be/ccccccccccc', answer: 'Africa' }
  ]
};

describe('Packs - validation', () => {
  test('pack minimal : valeurs par défaut', () => {
    const { errors, value } = validatePack({ name: '  Années 90  ' });
    assert.deepStrictEqual(errors, []);
    assert.deepStrictEqual(value, { name: 'Années 90', description: '', cover: { emoji: '', tone: 'violet' }, questionIds: [] });
  });

  test('bornes : nom, description, emoji, ton, extraits', () => {
    assert.strictEqual(validatePack({ name: '   ' }).errors.length, 1);
    assert.strictEqual(validatePack({ name: 'x'.repeat(61) }).errors.length, 1);
    assert.deepStrictEqual(validatePack({ name: 'x'.repeat(60) }).errors, []);
    assert.strictEqual(validatePack({ name: 'a', description: 'x'.repeat(281) }).errors.length, 1);
    assert.strictEqual(validatePack({ name: 'a', cover: { emoji: '123456789' } }).errors.length, 1);
    assert.strictEqual(validatePack({ name: 'a', cover: { tone: 'noir' } }).errors.length, 1);
    assert.deepStrictEqual(validatePack({ name: 'a', cover: { emoji: '🎸', tone: 'cyan' } }).value.cover, { emoji: '🎸', tone: 'cyan' });
    assert.strictEqual(validatePack({ name: 'a', questionIds: [''] }).errors.length, 1);
    assert.strictEqual(validatePack({ name: 'a', questionIds: Array.from({ length: 501 }, (_, i) => `q${i}`) }).errors.length, 1);
    assert.deepStrictEqual(validatePack({ name: 'a', questionIds: ['b', 'a', 'b'] }).value.questionIds, ['b', 'a']);
    assert.strictEqual(validatePack(null).errors.length, 1);
  });

  test('packIds d’une partie : ≤ 20 textes non vides', () => {
    assert.ok(isValidPackIds(undefined));
    assert.ok(isValidPackIds([]));
    assert.ok(isValidPackIds(['a', 'b']));
    assert.ok(!isValidPackIds('a'));
    assert.ok(!isValidPackIds(['']));
    assert.ok(!isValidPackIds([1]));
    assert.ok(!isValidPackIds(Array.from({ length: PACK_LIMITS.PER_GAME_MAX + 1 }, (_, i) => `p${i}`)));
  });
});

describe('Packs - extraits', () => {
  test('résolution par id, alias mediaUrl pour une ancienne question, manquants', () => {
    const all = playableQuestions(BANK);
    const { questions, missing } = resolveQuestionIds(all, ['q3', 'https://youtu.be/legacy00001', 'absent', 'q3']);
    assert.deepStrictEqual(questions.map(q => q.answer), ['Africa', 'Ancienne']);
    assert.deepStrictEqual(missing, ['absent']);
  });

  test('liste publique : nombre jouable et thèmes, jamais une réponse ni un lien, triée par nom', () => {
    const packs = [
      { id: 'p2', name: 'Zut', questionIds: ['q1'], updatedAt: 't' },
      { id: 'p1', name: 'Écrans', description: 'd', cover: { emoji: '📺', tone: 'rose' }, questionIds: ['q1', 'q2', 'absent'], updatedAt: 't' }
    ];
    const dead = new Set(['q1']);
    const list = publicPacks(packs, playableQuestions(BANK, dead));
    assert.deepStrictEqual(list.map(p => [p.name, p.count, p.categories]), [['Écrans', 1, ['anime', 'musique']], ['Zut', 0, []]]);
    const json = JSON.stringify(list);
    for (const secret of ['Naruto', 'Bleach', 'Africa', 'youtu']) assert.ok(!json.includes(secret), secret);
  });

  test('pool d’une partie : union des packs, sans filtre de thème, packs inconnus ignorés', () => {
    const packs = [
      { id: 'p1', name: 'A', questionIds: ['q1', 'q2'] },
      { id: 'p2', name: 'B', questionIds: ['q2', 'q3'] }
    ];
    const pool = buildPackPool(playableQuestions(BANK), packs, ['p1', 'p2', 'inconnu'], 15);
    assert.deepStrictEqual(pool.map(q => q.id).sort(), ['q1', 'q2', 'q3']);
    assert.ok(pool.every(q => q.timeLimit === 15));
    assert.deepStrictEqual(packLabels(packs, ['p2', 'inconnu']), [{ id: 'p2', name: 'B' }]);
  });
});
