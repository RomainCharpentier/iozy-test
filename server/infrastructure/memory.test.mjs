/**
 * Phase 7 (infrastructure) : dépôts des soirées et des
 * statistiques d'extraits. Dossier temporaire : jamais le vrai data/.
 */
import { test, describe, before, beforeEach, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { addGameToEvening, loadEvenings, findEvening, updateEvening, eraseIdentity, EveningNotFoundError } from './eveningRepository.js';
import { loadExtractStats, recordExtractStats } from './extractStatsRepository.js';
import { CorruptedDataFileError } from './jsonFile.js';
import { store } from './storage.js';
import { dataFilePath } from './dataFile.js';

describe('Dépôts de la mémoire', () => {
  let dir;
  const saved = { EVENINGS_FILE: process.env.EVENINGS_FILE, EXTRACT_STATS_FILE: process.env.EXTRACT_STATS_FILE, EVENING_RETENTION_DAYS: process.env.EVENING_RETENTION_DAYS };

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-memory-'));
    process.env.EVENINGS_FILE = path.join(dir, 'evenings.json');
    process.env.EXTRACT_STATS_FILE = path.join(dir, 'extract-stats.json');
  });
  after(async () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await fs.rm(dir, { recursive: true, force: true });
  });
  beforeEach(async () => {
    delete process.env.EVENING_RETENTION_DAYS;
    await fs.rm(process.env.EVENINGS_FILE, { force: true });
    await fs.rm(process.env.EXTRACT_STATS_FILE, { force: true });
  });

  const record = (id, endedAt, participants = [{ key: 'k1', name: 'Paul', avatar: '🦊', deviceKey: 'dk1' }]) => ({
    id, roomCode: 'ABCDEF', startedAt: endedAt, participants,
    game: { endedAt, mode: 'speed', source: { categories: [] }, questionCount: 0, ranking: [{ participant: 'k1', score: 3, rank: 1 }], extracts: [] },
  });

  test('sous node --test, sans variable : jamais data/', () => {
    const file = dataFilePath('NIMPORTE_QUOI_FILE', 'evenings.json', { NODE_TEST_CONTEXT: 'child-v8' });
    assert.ok(!file.includes(`${path.sep}data${path.sep}`));
    assert.ok(file.startsWith(os.tmpdir()));
  });

  test('upsert : une soirée par id, parties ajoutées ; écritures concurrentes sans perte', async () => {
    const now = new Date().toISOString();
    await Promise.all([addGameToEvening(record('e1', now)), addGameToEvening(record('e1', now)), addGameToEvening(record('e2', now))]);
    const evenings = await loadEvenings();
    assert.strictEqual(evenings.length, 2);
    assert.strictEqual((await findEvening('e1')).games.length, 2);
    assert.strictEqual(await findEvening('absente'), null);
  });

  test('beaucoup de soirées : compressées, sous la limite de Redis, et relues entières', async () => {
    const now = new Date().toISOString();
    const evenings = Array.from({ length: 300 }, (_, i) => ({
      ...record(`soiree-${i}`, now), title: 't', updatedAt: now,
      games: Array.from({ length: 30 }, () => record('', now).game),
    }));
    const plain = JSON.stringify({ evenings });
    // Un fichier écrit avant la compression se lit toujours
    await fs.writeFile(process.env.EVENINGS_FILE, plain);
    await addGameToEvening(record('neuve', now));
    const { size } = await fs.stat(process.env.EVENINGS_FILE);
    assert.ok(size < plain.length / 5, `${size} octets pour ${plain.length}`);
    assert.strictEqual((await loadEvenings()).length, 301);
    await addGameToEvening(record('neuve', now));
    assert.strictEqual((await findEvening('neuve')).games.length, 2);
    assert.strictEqual((await findEvening('soiree-7')).games.length, 30);
  });

  test('conservation : retirées à l’écriture, ignorées à la lecture', async () => {
    const old = new Date(Date.now() - 400 * 86400000).toISOString();
    await fs.writeFile(process.env.EVENINGS_FILE, JSON.stringify({ evenings: [{ ...record('vieille', old), title: 't', participants: [], games: [], updatedAt: old }] }));
    assert.deepStrictEqual(await loadEvenings(), []);
    await assert.rejects(updateEvening('vieille', e => e), EveningNotFoundError);
    await addGameToEvening(record('neuve', new Date().toISOString()));
    const raw = JSON.parse(await fs.readFile(process.env.EVENINGS_FILE, 'utf-8'));
    assert.deepStrictEqual(raw.evenings.map(e => e.id), ['neuve']);

    process.env.EVENING_RETENTION_DAYS = '500';
    await fs.writeFile(process.env.EVENINGS_FILE, JSON.stringify({ evenings: [{ ...record('vieille', old), participants: [], games: [], updatedAt: old }] }));
    assert.strictEqual((await loadEvenings()).length, 1);
  });

  test('effacement : compte les soirées touchées', async () => {
    const now = new Date().toISOString();
    await addGameToEvening(record('e1', now));
    await addGameToEvening(record('e2', now));
    await addGameToEvening(record('e3', now, [{ key: 'k9', name: 'Léa', avatar: '🐱', deviceKey: 'autre' }]));
    assert.strictEqual(await eraseIdentity({ deviceKey: 'dk1', accountKey: null }), 2);
    assert.strictEqual(await eraseIdentity({ deviceKey: 'dk1', accountKey: null }), 0);
    const text = await fs.readFile(process.env.EVENINGS_FILE, 'utf-8');
    assert.ok(!text.includes('dk1') && !text.includes('Paul'));
  });

  test('soirée inconnue, refus, rien à effacer : pas de lecture complète (elle se compte chez Redis)', async t => {
    await addGameToEvening(record('e1', new Date().toISOString()));
    const read = t.mock.method(store, 'read');
    await assert.rejects(updateEvening('inventee', e => e), EveningNotFoundError);
    await assert.rejects(updateEvening('e1', () => { throw new Error('refusé'); }), /refusé/);
    assert.strictEqual(await eraseIdentity({ deviceKey: 'inconnu', accountKey: null }), 0);
    assert.strictEqual(read.mock.callCount(), 0);
  });

  test('fichier illisible : erreur, jamais écrasé', async () => {
    await fs.writeFile(process.env.EVENINGS_FILE, '{ pas du json');
    await assert.rejects(loadEvenings(), CorruptedDataFileError);
    await assert.rejects(addGameToEvening(record('e1', new Date().toISOString())), CorruptedDataFileError);
    assert.strictEqual(await fs.readFile(process.env.EVENINGS_FILE, 'utf-8'), '{ pas du json');

    await fs.writeFile(process.env.EXTRACT_STATS_FILE, '[]');
    await assert.rejects(loadExtractStats(), CorruptedDataFileError);
    await assert.rejects(recordExtractStats([{ questionKey: 'q', players: 1, found: 1, foundMs: [] }]), CorruptedDataFileError);
    assert.strictEqual(await fs.readFile(process.env.EXTRACT_STATS_FILE, 'utf-8'), '[]');
  });

  test('statistiques : cumul par extrait', async () => {
    await recordExtractStats([{ questionKey: 'q1', players: 3, found: 1, foundMs: [1500] }], 'T1');
    await recordExtractStats([{ questionKey: 'q1', players: 2, found: 2, foundMs: [500, 1000] }], 'T2');
    assert.deepStrictEqual(await loadExtractStats(), {
      q1: { plays: 2, players: 5, found: 3, foundMsTotal: 3000, foundTimed: 3, lastPlayedAt: 'T2' },
    });
  });
});
