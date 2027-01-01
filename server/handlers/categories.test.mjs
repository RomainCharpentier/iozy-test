/** Supprimer un thème : confirmé s'il a des extraits, qui vont à la corbeille ; et son groupe */
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-themes-'));
process.env.CATEGORIES_FILE = path.join(dir, 'categories.json');
process.env.QUESTIONS_FILE = path.join(dir, 'questions.json');
process.env.TRASH_FILE = path.join(dir, 'trash.json');
const { createCategory, updateCategoryHandler, removeCategory } = await import('./categoryHandlers.js');
const { loadCategories } = await import('../infrastructure/categoryRepository.js');
const { loadQuestions } = await import('../infrastructure/questionRepository.js');
const { loadTrash } = await import('../infrastructure/trashRepository.js');

async function call(handler, req) {
  const out = { status: 200 };
  const res = { status: code => ((out.status = code), res), json: body => ((out.body = body), res) };
  await handler({ params: {}, query: {}, body: {}, ...req }, res);
  return out;
}
const extract = (id, category) => ({ id, category, type: 'video', mediaUrl: `https://youtu.be/${id}`, answer: id });
const remove = (id, query = {}) => call(removeCategory, { params: { id }, query });
const ids = async () => (await loadCategories()).map(c => c.id);

beforeEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir);
  const both = extract('les-deux', ['jeux', 'films']);
  await fs.writeFile(process.env.QUESTIONS_FILE, JSON.stringify({
    jeux: [extract('mario', 'jeux'), extract('zelda', 'jeux'), both],
    films: [both],
  }));
});
after(() => fs.rm(dir, { recursive: true, force: true }));

test('un thème qui a des extraits se confirme : rien ne part avant', async () => {
  assert.deepStrictEqual(await remove('jeux'), {
    status: 409, body: { error: 'Ce thème contient des extraits.', count: 2, shared: 1 },
  });
  assert.ok((await ids()).includes('jeux'));
  assert.strictEqual((await loadQuestions()).jeux.length, 3);
});

test('confirmé : ses extraits vont à la corbeille, celui d’un autre thème y reste', async () => {
  assert.strictEqual((await remove('jeux', { questions: 'delete' })).status, 200);
  assert.ok(!(await ids()).includes('jeux'), 'un thème par défaut supprimé ne revient pas');
  const bank = await loadQuestions();
  assert.deepStrictEqual(Object.keys(bank), ['films']);
  assert.deepStrictEqual(bank.films.map(q => [q.id, q.category]), [['les-deux', ['films']]]);
  assert.deepStrictEqual((await loadTrash()).map(e => e.id).sort(), ['mario', 'zelda']);
});

test('un thème vide part tout de suite, un inconnu est refusé, un supprimé se recrée', async () => {
  assert.strictEqual((await remove('disney')).status, 200);
  assert.strictEqual((await remove('disney')).status, 404);
  // Une autre écriture ne le fait pas revenir
  await call(updateCategoryHandler, { params: { id: 'films' }, body: { name: 'Cinéma' } });
  assert.ok(!(await ids()).includes('disney'));
  assert.strictEqual((await call(createCategory, { body: { id: 'disney', name: 'Disney' } })).status, 201);
  assert.strictEqual((await ids()).filter(id => id === 'disney').length, 1);
});

test('corbeille illisible : ni les extraits ni le thème ne partent', async () => {
  await fs.writeFile(process.env.TRASH_FILE, '{pas du json');
  assert.strictEqual((await remove('jeux', { questions: 'delete' })).status, 500);
  assert.ok((await ids()).includes('jeux'));
  assert.strictEqual((await loadQuestions()).jeux.length, 3);
});

test('le groupe d’un thème se choisit, se change, et doit exister', async () => {
  const rap = { id: 'musique-rap', name: 'Rap', group: 'musique' };
  assert.strictEqual((await call(createCategory, { body: rap })).status, 201);
  await call(updateCategoryHandler, { params: { id: rap.id }, body: { group: '' } });
  assert.strictEqual((await loadCategories()).find(c => c.id === rap.id).group, '');
  assert.strictEqual((await call(createCategory, { body: { ...rap, id: 'x', group: 'sport' } })).status, 400);
  assert.strictEqual((await call(updateCategoryHandler, { params: { id: rap.id }, body: { group: 3 } })).status, 400);
});

test('l’icône et la couleur d’un thème se choisissent, et se contrôlent', async () => {
  const rap = { id: 'musique-rap', name: 'Rap', group: 'musique', icon: 'mic', tone: 'amber' };
  assert.strictEqual((await call(createCategory, { body: rap })).status, 201);
  await call(updateCategoryHandler, { params: { id: rap.id }, body: { icon: 'rocket' } });
  assert.deepStrictEqual((await loadCategories()).find(c => c.id === rap.id), { ...rap, icon: 'rocket' });
  for (const bad of [{ tone: 'url(x)' }, { icon: '<svg>' }, { icon: 3 }]) {
    assert.strictEqual((await call(updateCategoryHandler, { params: { id: rap.id }, body: bad })).status, 400);
    assert.strictEqual((await call(createCategory, { body: { ...rap, id: 'x', ...bad } })).status, 400);
  }
});
