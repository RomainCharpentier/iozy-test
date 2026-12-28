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
