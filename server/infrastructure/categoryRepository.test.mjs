import { test } from 'node:test';
import assert from 'node:assert';
import { withDefaultCategories } from './categoryRepository.js';

test('une catégorie par défaut absente de la liste enregistrée prend sa place, le reste ne bouge pas', () => {
  const saved = ['chansons', 'series', 'animes', 'films', 'jeux', 'disney'].map(id => ({ id, name: `${id} !`, emoji: '' }));
  const list = withDefaultCategories(saved);
  assert.deepStrictEqual(
    list.map(c => c.id),
    ['chansons', 'series', 'animes', 'animes-openings', 'animes-endings', 'films', 'jeux', 'disney', 'dessins-animes']
  );
  assert.strictEqual(list[0].name, 'chansons !', 'un nom modifié est gardé');
  assert.strictEqual(saved.length, 6);
});

test('un thème qui porte encore son ancien nom par défaut prend le nouveau, pas un nom choisi', () => {
  const names = list => withDefaultCategories(list).find(c => c.id === 'animes').name;
  assert.strictEqual(names([{ id: 'animes', name: 'Animes', emoji: '🎌' }]), 'Animes OST');
  assert.strictEqual(names([{ id: 'animes', name: 'Mangas', emoji: '🎌' }]), 'Mangas');
});
