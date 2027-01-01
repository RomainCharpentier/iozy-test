import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createExpressApp } from '../config/server.js';
import { createSkinHandlers } from './skinHandlers.js';
import { createSkinRepository } from '../infrastructure/skinRepository.js';
import { CHIBI_AVATARS } from '../domain/chibi.js';
import { applyCustomSkins } from '../domain/customSkins.js';
import { store } from '../infrastructure/storage.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('fake-png')]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 fake')]);
const png = `data:image/png;base64,${PNG.toString('base64')}`;
const webp = `data:image/webp;base64,${WEBP.toString('base64')}`;
const files = Object.fromEntries(['neutral', 'happy', 'sad'].flatMap(p => [[p, webp], [`${p}-zones-a`, png]]));
const body = over => JSON.stringify({
  avatar: 'kazoo', outfit: 'pompier', name: 'Pompier', rarity: 'mythique',
  zones: { dominant: { map: '0.r', source: '#fcb231', keepValue: 0.35 } }, head: [100, 20, 300, 300], files, ...over,
});

async function listen(app) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) };
}

function appIn(dir, { admin = true, outfitWriter = null } = {}) {
  const skinHandlers = createSkinHandlers({
    repository: createSkinRepository({ dir }),
    adminOf: async () => (admin ? { pseudo: 'admin' } : null),
    outfitWriter,
  });
  // la banque reste ouverte (garde d'écriture passante) : seul l'admin compte pour l'atelier
  return createExpressApp({ writeGuard: (req, res, next) => next(), skinHandlers });
}

test('atelier : enregistrer, lister, servir, refaire, retirer un skin', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-skins-'));
  const { url, close } = await listen(appIn(dir));
  const post = b => fetch(url + '/api/skins', { method: 'POST', headers: { 'content-type': 'application/json' }, body: b });
  try {
    const created = await post(body());
    assert.equal(created.status, 201);
    const { skin } = await created.json();
    assert.deepEqual([skin.kind, skin.name, skin.files.neutral], ['new', 'Pompier', 'neutral.webp']);
    const kazoo = CHIBI_AVATARS.find(a => a.id === 'kazoo');
    assert.deepEqual(kazoo.palettes.slice(-2).map(([id]) => id), ['pompier', 'platine'], 'la palette entre au catalogue');

    const { skins } = await (await fetch(url + '/api/skins')).json();
    assert.equal(skins.length, 1);
    const image = await fetch(`${url}/api/skins/files/kazoo/pompier/${skin.rev}/neutral.webp`);
    assert.equal(image.status, 200);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), WEBP);
    assert.match(image.headers.get('cache-control'), /immutable/);

    // un fichier inventé s'arrête au registre
    const read = t.mock.method(store, 'read');
    assert.equal((await fetch(`${url}/api/skins/files/kazoo/pompier/${skin.rev}/invente.webp`)).status, 404);
    assert.equal(read.mock.callCount(), 0);

    // refaire la planche : même sorte, même nom, nouvelle révision, l'ancienne s'efface
    await new Promise(r => setTimeout(r, 5));
    const redone = await (await post(body({ name: 'Autre nom', rarity: 'legendaire' }))).json();
    assert.deepEqual([redone.skin.kind, redone.skin.name, redone.skin.rarity], ['new', 'Pompier', 'mythique']);
    assert.notEqual(redone.skin.rev, skin.rev);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'kazoo', 'pompier')), [redone.skin.rev]);

    // une planche refaite pour un skin du jeu
    const ninja = await (await post(body({ avatar: 'pulsar', outfit: 'ninja' }))).json();
    assert.deepEqual([ninja.skin.kind, ninja.skin.name], ['redo', 'Ninja']);

    assert.equal((await post(body({ outfit: 'origin' }))).status, 400);
    assert.equal((await fetch(url + '/api/skins/kazoo/inconnu', { method: 'DELETE' })).status, 404);
    assert.equal((await fetch(url + '/api/skins/kazoo/pompier', { method: 'DELETE' })).status, 204);
    assert.ok(!kazoo.palettes.some(([id]) => id === 'pompier'), 'la palette repart');
    assert.ok(!fs.existsSync(path.join(dir, 'kazoo', 'pompier')));
    assert.equal((await (await fetch(url + '/api/skins')).json()).skins.length, 1);

    // au redémarrage, le registre repose les palettes
    applyCustomSkins([]);
    await post(body());
    applyCustomSkins([]);
    await createSkinHandlers({ repository: createSkinRepository({ dir }) }).ready;
    assert.ok(kazoo.palettes.some(([id]) => id === 'pompier'));
  } finally {
    applyCustomSkins([]);
    await close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atelier : régler un skin du jeu, ajouter un chroma ; le registre garde tout, retirer la tenue retire ses chromas', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-skins-'));
  const { url, close } = await listen(appIn(dir));
  const send = (method, route, b) => fetch(url + route, { method, headers: { 'content-type': 'application/json' }, body: b });
  const kazoo = CHIBI_AVATARS.find(a => a.id === 'kazoo');
  const nameOf = id => kazoo.palettes.find(([p]) => p === id)?.[1];
  try {
    assert.equal((await send('PATCH', '/api/skins/kazoo/jazz', '{"name":"Swing"}')).status, 204);
    assert.equal((await send('PATCH', '/api/skins/kazoo/jazz', '{"rarity":"rare","hidden":true}')).status, 204);
    assert.equal((await send('PATCH', '/api/skins/kazoo/inconnu', '{"name":"X"}')).status, 400);
    assert.equal((await send('POST', '/api/skins', body())).status, 201);
    const chroma = JSON.stringify({ avatar: 'kazoo', id: 'caserne', base: 'pompier', name: 'Caserne', rarity: 'rare', values: { dominant: '#ff0000' } });
    const saved = await send('POST', '/api/skins/chroma', chroma);
    assert.equal(saved.status, 201);
    assert.equal((await saved.json()).skin.base, 'pompier');
    assert.equal((await send('POST', '/api/skins/chroma', chroma)).status, 400, 'nom déjà pris');
    const list = await (await fetch(url + '/api/skins')).json();
    assert.deepEqual(list.overrides, { 'kazoo:jazz': { name: 'Swing', rarity: 'rare', hidden: true } });
    assert.deepEqual([nameOf('jazz'), nameOf('caserne')], ['Swing', 'Caserne']);
    // au redémarrage
    applyCustomSkins([]);
    assert.equal(nameOf('jazz'), 'Jazz');
    await createSkinHandlers({ repository: createSkinRepository({ dir }) }).ready;
    assert.deepEqual([nameOf('jazz'), nameOf('caserne')], ['Swing', 'Caserne']);
    assert.equal((await send('DELETE', '/api/skins/kazoo/pompier')).status, 204);
    assert.deepEqual([nameOf('pompier'), nameOf('caserne'), nameOf('jazz')], [undefined, undefined, 'Swing']);
  } finally {
    applyCustomSkins([]);
    await close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atelier : réservé aux admins, la garde passe avant la lecture du corps', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-skins-'));
  const { url, close } = await listen(appIn(dir, { admin: false }));
  try {
    const res = await fetch(url + '/api/skins', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body() });
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { error: 'Réservé aux administrateurs.' });
    assert.equal((await fetch(url + '/api/skins/kazoo/pompier', { method: 'DELETE' })).status, 403);
    for (const [method, route] of [['PATCH', '/api/skins/kazoo/jazz'], ['POST', '/api/skins/chroma']]) {
      const refused = await fetch(url + route, { method, headers: { 'content-type': 'application/json' }, body: '{"name":"X"}' });
      assert.equal(refused.status, 403, route);
    }
    const outfit = await fetch(url + '/api/skins/outfit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(outfit.status, 403);
    assert.equal((await fetch(url + '/api/skins')).status, 200, 'la liste est publique');
  } finally {
    await close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atelier : la tenue décrite en français devient la tenue du prompt', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-skins-'));
  const seen = [];
  const outfitWriter = async input => {
    seen.push(input);
    return { outfit: 'A firefighter uniform in amber and navy.', notes: 'Rouge remplacé par l’ambre.' };
  };
  const ask = (url, over) => fetch(url + '/api/skins/outfit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ character: 'Kazoo', colours: 'dominant amber #FFCF5C, accent cyan #4FD8E8', accessories: 'a shako hat', description: 'un pompier en rouge', freeAccessories: true, ...over }),
  });
  const withAi = await listen(appIn(dir, { outfitWriter }));
  const withoutAi = await listen(appIn(dir));
  try {
    const res = await ask(withAi.url);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { outfit: 'A firefighter uniform in amber and navy.', notes: 'Rouge remplacé par l’ambre.' });
    assert.deepEqual(seen[0], { character: 'Kazoo', colours: 'dominant amber #FFCF5C, accent cyan #4FD8E8', accessories: 'a shako hat', description: 'un pompier en rouge', freeAccessories: true });
    // modifier un skin : son nom part avec la demande
    assert.equal((await ask(withAi.url, { currentOutfit: 'Tambour-major', description: 'la veste en cyan' })).status, 200);
    assert.equal(seen[1].currentOutfit, 'Tambour-major');
    assert.equal((await ask(withAi.url, { currentOutfit: '' })).status, 400);
    assert.equal((await ask(withAi.url, { description: '  ' })).status, 400);
    assert.equal((await ask(withAi.url, { description: 'x'.repeat(1201) })).status, 400);
    const off = await ask(withoutAi.url);
    assert.equal(off.status, 503);
    assert.match((await off.json()).error, /en anglais/);
  } finally {
    await withAi.close();
    await withoutAi.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atelier : l’IA (client simulé) reçoit la demande comme une donnée et rend sa tenue', async () => {
  const { createSkinOutfitWriter } = await import('../infrastructure/aiSkinOutfit.js');
  const calls = [];
  const client = { beta: { messages: { parse: async params => {
    calls.push(params);
    return { stop_reason: 'end_turn', parsed_output: { outfit: ' A navy raincoat. ', notes: '' } };
  } } } };
  const write = createSkinOutfitWriter({ client });
  const out = await write({ character: 'Bobine', colours: 'pink, amber', accessories: 'beret', freeAccessories: false, description: 'un ciré' });
  assert.deepEqual(out, { outfit: 'A navy raincoat.', notes: '' });
  assert.equal(calls[0].model, 'claude-opus-5-5');
  assert.equal(calls[0].fallbacks, 'default');
  assert.match(calls[0].messages[0].content, /Keep the signature accessories[\s\S]*un ciré$/);
  await write({ character: 'Kazoo', colours: 'amber', accessories: 'shako', description: 'la veste en cyan', currentOutfit: 'Tambour-major' });
  assert.match(calls[1].messages[0].content, /Current outfit \(shown in the attached image\): Tambour-major[\s\S]*Changes asked by the admin \(French\):\nla veste en cyan$/);
  const refused = createSkinOutfitWriter({ client: { beta: { messages: { parse: async () => ({ stop_reason: 'refusal' }) } } } });
  assert.equal(await refused({ character: 'x', colours: 'x', accessories: 'x', description: 'x' }), null);
});
