import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRedisStore, keyOf, storeFromEnv, diskStore } from './storage.js';

/** Un Upstash simulé : l'API REST (POST d'une commande) sur une Map */
function fakeUpstash({ failOn = null } = {}) {
  const db = new Map();
  const calls = [];
  async function fetchImpl(url, { headers, body }) {
    const [cmd, ...args] = JSON.parse(body);
    calls.push({ url, auth: headers.Authorization, cmd, args });
    const reply = (status, payload) => ({ ok: status < 400, status, json: async () => payload });
    if (cmd === failOn) return reply(500, { error: 'ERR panne simulée' });
    if (cmd === 'GET') return reply(200, { result: db.get(args[0]) ?? null });
    if (cmd === 'SET') { db.set(args[0], args[1]); return reply(200, { result: 'OK' }); }
    if (cmd === 'DEL') { let n = 0; for (const k of args) n += db.delete(k) ? 1 : 0; return reply(200, { result: n }); }
    if (cmd === 'SCAN') {
      const prefix = args[2].replace(/\\(.)/g, '$1').slice(0, -1);
      return reply(200, { result: ['0', [...db.keys()].filter(k => k.startsWith(prefix))] });
    }
    return reply(400, { error: `ERR commande inconnue ${cmd}` });
  }
  return { db, calls, fetchImpl };
}

test('stockage Redis : écrire, relire, effacer un dossier', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-store-'));
  try {
    const upstash = fakeUpstash();
    const store = createRedisStore({ url: 'https://exemple.upstash.io', token: 'jeton', fetchImpl: upstash.fetchImpl, dataDir });
    const file = path.join(dataDir, 'accounts.json');

    assert.equal(await store.read(file), null, 'absent partout = null');
    await store.write(file, '{"accounts":[]}');
    assert.equal((await store.read(file)).toString('utf-8'), '{"accounts":[]}');
    assert.ok(upstash.db.has('iozytest:accounts.json'));
    assert.equal(upstash.calls[0].auth, 'Bearer jeton');
    assert.ok(!fs.existsSync(file), 'rien sur le disque');

    // les images passent telles quelles
    const image = Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 255]);
    const a = path.join(dataDir, 'skins', 'kazoo', 'pompier', 'r1', 'neutral.webp');
    const b = path.join(dataDir, 'skins', 'kazoo', 'pompier', 'r1', 'happy.webp');
    const voisin = path.join(dataDir, 'skins', 'kazoo', 'pompier2', 'r1', 'neutral.webp');
    for (const f of [a, b, voisin]) await store.write(f, image);
    assert.deepEqual(await store.read(a), image);

    await store.remove(path.join(dataDir, 'skins', 'kazoo', 'pompier'));
    assert.equal(await store.read(a), null);
    assert.equal(await store.read(b), null);
    assert.deepEqual(await store.read(voisin), image, 'un dossier au nom voisin reste');
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('stockage Redis : une clé absente se lit dans le jeu de données livré', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-store-'));
  try {
    const file = path.join(dataDir, 'questions.json');
    fs.writeFileSync(file, '{"films":[]}');
    const upstash = fakeUpstash();
    const store = createRedisStore({ url: 'u', token: 't', fetchImpl: upstash.fetchImpl, dataDir });
    assert.equal((await store.read(file)).toString(), '{"films":[]}');
    await store.write(file, '{"series":[]}');
    assert.equal((await store.read(file)).toString(), '{"series":[]}', 'Redis prime ensuite');
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('stockage Redis : une lecture récente resservie, à jour des écritures', async () => {
  const upstash = fakeUpstash();
  let time = 0;
  const store = createRedisStore({ url: 'u', token: 't', fetchImpl: upstash.fetchImpl, dataDir: os.tmpdir(), now: () => time });
  const file = path.join(os.tmpdir(), 'accounts.json');
  const recent = async () => (await store.readRecent(file)).toString();
  const gets = () => upstash.calls.filter(c => c.cmd === 'GET').length;

  await store.write(file, 'un');
  assert.equal(await recent(), 'un');
  assert.equal(gets(), 0, 'ce qui vient d’être écrit ne se relit pas');
  await store.write(file, 'deux');
  assert.equal(await recent(), 'deux');

  // Écrit par un autre serveur (pendant un déploiement) : vu au bout d'une minute
  upstash.db.set(keyOf(file, os.tmpdir()), Buffer.from('trois').toString('base64'));
  assert.equal(await recent(), 'deux');
  assert.equal((await store.read(file)).toString(), 'trois', 'avant une modification : toujours Redis');
  upstash.db.set(keyOf(file, os.tmpdir()), Buffer.from('quatre').toString('base64'));
  time += 60_001;
  assert.equal(await recent(), 'quatre');

  // Une lecture partie avant une écriture ne remet pas l'ancienne valeur
  time += 60_001;
  const slow = store.readRecent(file);
  await store.write(file, 'cinq');
  await slow;
  assert.equal(await recent(), 'cinq');

  await store.remove(file);
  assert.equal(await store.readRecent(file), null);
});

test('stockage Redis : écriture faite mais réponse perdue, une lecture déjà partie ne garde pas l’ancienne valeur', async () => {
  const upstash = fakeUpstash();
  const fetchImpl = async (url, options) => {
    const reply = await upstash.fetchImpl(url, options);
    if (JSON.parse(options.body)[0] === 'SET') throw new Error('réseau coupé');
    return reply;
  };
  const store = createRedisStore({ url: 'u', token: 't', fetchImpl, dataDir: os.tmpdir() });
  const file = path.join(os.tmpdir(), 'perdu.json');
  upstash.db.set(keyOf(file, os.tmpdir()), Buffer.from('ancien').toString('base64'));
  const slow = store.readRecent(file);
  await assert.rejects(store.write(file, 'neuf'));
  await slow;
  assert.equal((await store.readRecent(file)).toString(), 'neuf');
});

test('stockage Redis : une panne lève une erreur, rien en silence', async () => {
  const upstash = fakeUpstash({ failOn: 'SET' });
  const store = createRedisStore({ url: 'u', token: 't', fetchImpl: upstash.fetchImpl, dataDir: os.tmpdir() });
  await assert.rejects(store.write(path.join(os.tmpdir(), 'x.json'), '{}'), /Stockage Redis : SET refusé \(ERR panne simulée\)/);
});

test('stockage : clés et choix du disque ou de Redis', () => {
  const dataDir = path.resolve('/srv/app/data');
  assert.equal(keyOf(path.join(dataDir, 'skins', 'skins.json'), dataDir), 'iozytest:skins/skins.json');
  assert.equal(storeFromEnv({}), diskStore);
  assert.equal(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'u', UPSTASH_REDIS_REST_TOKEN: 't', NODE_TEST_CONTEXT: 'child' }), diskStore, 'jamais la vraie base sous node --test');
  assert.notEqual(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'u', UPSTASH_REDIS_REST_TOKEN: 't' }), diskStore);
});

test('disque : écrire pendant des lectures ne rate jamais', async () => {
  // Sous Windows, rename refuse (EPERM) de remplacer un fichier ouvert
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-lu-')), 'a.json');
  await diskStore.write(file, '0');
  let done = false;
  const readers = Array.from({ length: 6 }, async () => {
    while (!done) await diskStore.read(file);
  });
  try {
    for (let i = 1; i <= 50; i++) await diskStore.write(file, String(i));
  } finally {
    done = true;
    await Promise.all(readers);
  }
  assert.equal(String(await diskStore.read(file)), '50');
  fs.rmSync(path.dirname(file), { recursive: true });
});
