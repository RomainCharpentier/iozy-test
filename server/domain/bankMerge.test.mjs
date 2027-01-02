import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeBanks } from './bankMerge.js';

const video = n => `https://www.youtube.com/watch?v=${String(n).padStart(11, '0')}`;
const q = (id, extra = {}) => ({ id, category: 'films', type: 'video', mediaUrl: video(id), answer: `Film ${id}`, ...extra });
const answers = list => list.map(question => question.answer);

test('un extrait ajouté au dépôt rejoint la banque en ligne', () => {
  const merged = mergeBanks({ base: { films: [q('1')] }, shipped: { films: [q('1'), q('2')] }, saved: { films: [q('1')] } });
  assert.deepEqual(merged, { films: [q('1'), q('2')] });
});

test('un extrait ajouté, modifié ou supprimé en ligne le reste', () => {
  const base = { films: [q('1'), q('2')] };
  const shipped = { films: [q('1'), q('2'), q('3')] };
  const saved = { films: [q('1', { answer: 'Corrigé', updatedAt: 'x' }), q('9', { answer: 'En ligne' })] };
  assert.deepEqual(answers(mergeBanks({ base, shipped, saved }).films), ['Corrigé', 'En ligne', 'Film 3']);
});

test('une correction du dépôt passe sur un extrait intact en ligne, jamais sur un extrait modifié', () => {
  const base = { films: [q('1'), q('2')] };
  const shipped = { films: [q('1', { answer: 'Dépôt 1' }), q('2', { answer: 'Dépôt 2' })] };
  const saved = { films: [q('1', { updatedAt: 'x' }), q('2', { answer: 'En ligne 2' })] };
  assert.deepEqual(answers(mergeBanks({ base, shipped, saved }).films), ['Dépôt 1', 'En ligne 2']);
});

test('un extrait retiré du dépôt part, sauf s’il a été modifié en ligne', () => {
  const base = { films: [q('1'), q('2')] };
  const saved = { films: [q('1'), q('2', { answer: 'Gardé' })] };
  assert.deepEqual(answers(mergeBanks({ base, shipped: { films: [] }, saved }).films), ['Gardé']);
});

test('changer de thème compte comme une modification, des deux côtés', () => {
  const films = { films: [q('1')], series: [] };
  const series = { films: [], series: [q('1', { category: 'series' })] };
  assert.deepEqual(mergeBanks({ base: films, shipped: series, saved: films }), series, 'déplacé dans le dépôt');
  const corrected = { films: [q('1', { answer: 'Dépôt' })], series: [] };
  assert.deepEqual(mergeBanks({ base: films, shipped: corrected, saved: series }), series, 'déplacé en ligne');
});

test('une vidéo déjà ajoutée en ligne n’arrive pas en double du dépôt', () => {
  const saved = { films: [q('9', { mediaUrl: video('2') })] };
  assert.deepEqual(mergeBanks({ base: {}, shipped: { films: [q('2')] }, saved }), saved);
});

test('les entrées ne sont pas modifiées', () => {
  const saved = { films: [q('1')] };
  mergeBanks({ base: {}, shipped: { films: [q('2')], jeux: [q('3')] }, saved });
  assert.deepEqual(saved, { films: [q('1')] });
});

test('un titre ajouté en ligne reste, et la correction du dépôt passe quand même', () => {
  const base = { films: [q('1', { aliases: ['A'], hint: 'x' })] };
  const shipped = { films: [q('1', { aliases: ['A', 'Dépôt'], hint: 'y', startTime: 5 })] };
  const saved = { films: [q('1', { aliases: ['A', 'En ligne'], hint: 'x', updatedAt: 'x' })] };
  assert.deepEqual(mergeBanks({ base, shipped, saved }), { films: [q('1', { aliases: ['A', 'En ligne'], hint: 'y', startTime: 5 })] });
});
