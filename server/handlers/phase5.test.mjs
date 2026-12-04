/**
 * Phase 5 « La base et les packs » : corbeille, packs, contrôle des liens, import en lot,
 * parties tirées d'un pack. Fichiers temporaires : jamais le vrai data/, jamais YouTube.
 */
import { test, describe, before, beforeEach, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { createExpressApp } from '../config/server.js';
import { createWriteGuard } from '../config/writeGuard.js';
import { createLinkHandlers } from './linkHandlers.js';
import { createSuggestHandlers } from './suggestHandlers.js';
import { setupGameHandlers } from './gameHandlers.js';
import { setupRoomHandlers } from './roomHandlers.js';
import { createRoom, addPlayer, getRoomPreview } from '../domain/room.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { runLinkChecks, startLinkChecks, linkCheckIntervalHours } from '../infrastructure/linkCheckRunner.js';

const ENV_KEYS = ['QUESTIONS_FILE', 'TRASH_FILE', 'PACKS_FILE', 'LINK_CHECKS_FILE'];
const savedEnv = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));
let dir;

const yt = id => `https://www.youtube.com/watch?v=${id}`;
const Q1 = { id: 'q1', category: ['anime'], mediaUrl: yt('aaaaaaaaaaa'), answer: 'Naruto' };
const Q2 = { id: 'q2', category: ['anime', 'musique'], mediaUrl: yt('bbbbbbbbbbb'), answer: 'Bleach' };
const Q3 = { id: 'q3', category: ['musique'], mediaUrl: yt('ccccccccccc'), answer: 'Africa' };
// Deux plages d'une même vidéo
const Q4 = { id: 'q4', category: ['films'], mediaUrl: yt('ddddddddddd'), startTime: 0, endTime: 30, answer: 'Matrix' };
const Q5 = { id: 'q5', category: ['films'], mediaUrl: yt('ddddddddddd'), startTime: 60, endTime: 90, answer: 'Matrix 2' };
const BANK = { anime: [Q1, Q2], musique: [Q2, Q3], films: [Q4, Q5] };
const SECRETS = ['Naruto', 'Bleach', 'Africa', 'Matrix', 'youtube.com'];

const readJson = async file => JSON.parse(await fs.readFile(file, 'utf-8'));
const writeJson = (file, data) => fs.writeFile(file, JSON.stringify(data), 'utf-8');

async function resetFiles() {
  await writeJson(process.env.QUESTIONS_FILE, BANK);
  for (const key of ['TRASH_FILE', 'PACKS_FILE', 'LINK_CHECKS_FILE']) await fs.rm(process.env[key], { force: true });
}

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-phase5-'));
  process.env.QUESTIONS_FILE = path.join(dir, 'questions.json');
  process.env.TRASH_FILE = path.join(dir, 'trash.json');
  process.env.PACKS_FILE = path.join(dir, 'packs.json');
  process.env.LINK_CHECKS_FILE = path.join(dir, 'link-checks.json');
});

after(async () => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  await fs.rm(dir, { recursive: true, force: true });
});

async function listen(app) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) };
}

const noFetch = async () => { throw new Error('aucun réseau en test'); };
const openGuard = () => createWriteGuard({ env: {}, fetchImpl: noFetch, log: () => {} });
const closedGuard = () => createWriteGuard({ env: { NODE_ENV: 'production', IOZYCORE_API_URL: 'http://core.test' }, fetchImpl: noFetch });

/** Une app ouverte (éditeur) et une fermée (joueur), avec un fetch de liens simulé */
async function withApps(run, { linkFetch = noFetch, suggestHandlers } = {}) {
  const extra = { linkHandlers: createLinkHandlers({ fetchImpl: linkFetch }), ...(suggestHandlers ? { suggestHandlers } : {}) };
  const open = await listen(createExpressApp({ writeGuard: openGuard(), ...extra }));
  const closed = await listen(createExpressApp({ writeGuard: closedGuard(), ...extra }));
  const call = (base, method, route, body) => fetch(base + route, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? (method === 'GET' || method === 'DELETE' ? undefined : '{}') : JSON.stringify(body)
  });
  try {
    await run({
      editor: (method, route, body) => call(open.url, method, route, body),
      player: (method, route, body) => call(closed.url, method, route, body)
    });
  } finally {
    await open.close();
    await closed.close();
  }
}

describe('Corbeille (REST)', () => {
  beforeEach(resetFiles);

  test('suppression sans thème → corbeille ; restauration ; 404 ensuite', async () => {
    await withApps(async ({ editor }) => {
      const del = await editor('DELETE', '/api/questions/q2');
      assert.strictEqual(del.status, 200);
      assert.deepStrictEqual(await del.json(), { success: true, trashed: true });
      const bank = await readJson(process.env.QUESTIONS_FILE);
      assert.ok(!JSON.stringify(bank).includes('"q2"'));

      const trash = await (await editor('GET', '/api/trash')).json();
      assert.strictEqual(trash.length, 1);
      assert.strictEqual(trash[0].id, 'q2');
      assert.deepStrictEqual(trash[0].question.category.sort(), ['anime', 'musique']);
      assert.ok(trash[0].deletedAt);

      const restore = await editor('POST', '/api/trash/q2/restore');
      assert.strictEqual(restore.status, 200);
      assert.strictEqual((await restore.json()).id, 'q2');
      const after = await readJson(process.env.QUESTIONS_FILE);
      assert.ok(after.anime.some(q => q.id === 'q2') && after.musique.some(q => q.id === 'q2'));

      const again = await editor('POST', '/api/trash/q2/restore');
      assert.strictEqual(again.status, 404);
      assert.deepStrictEqual(await again.json(), { error: 'Déjà restauré ou supprimé définitivement.' });
    });
  });

  test('avec ?category : pas de corbeille', async () => {
    await withApps(async ({ editor }) => {
      const del = await editor('DELETE', '/api/questions/q2?category=anime');
      assert.deepStrictEqual(await del.json(), { success: true });
      assert.deepStrictEqual(await (await editor('GET', '/api/trash')).json(), []);
    });
  });

  test('restaurer alors que le même id est revenu dans la banque → 409', async () => {
    await withApps(async ({ editor }) => {
      await editor('DELETE', '/api/questions/q1');
      await editor('POST', '/api/questions', Q1);
      assert.strictEqual((await editor('POST', '/api/trash/q1/restore')).status, 409);
    });
  });

  test('suppression définitive : 204 puis 404 ; réservé à l’éditeur', async () => {
    await withApps(async ({ editor, player }) => {
      await editor('DELETE', '/api/questions/q3');
      assert.strictEqual((await player('GET', '/api/trash')).status, 401);
      assert.strictEqual((await player('DELETE', '/api/trash/q3')).status, 401);
      assert.strictEqual((await editor('DELETE', '/api/trash/q3')).status, 204);
      assert.strictEqual((await editor('DELETE', '/api/trash/q3')).status, 404);
    });
  });
});

describe('Packs (REST)', () => {
  beforeEach(resetFiles);

  test('création validée, liste publique sans réponse, détail réservé', async () => {
    await withApps(async ({ editor, player }) => {
      const invalid = await editor('POST', '/api/packs', { name: '', cover: { tone: 'noir' } });
      assert.strictEqual(invalid.status, 400);
      const body = await invalid.json();
      assert.strictEqual(body.error, 'Erreurs de validation');
      assert.strictEqual(body.details.length, 2);
      assert.strictEqual((await player('POST', '/api/packs', { name: 'x' })).status, 401);

      const created = await editor('POST', '/api/packs', { name: 'Soirée animés', cover: { emoji: '🍥' }, questionIds: ['q1', 'q2', 'q4', 'absent'] });
      assert.strictEqual(created.status, 201);
      const pack = await created.json();
      assert.ok(pack.id && pack.createdAt && pack.updatedAt);
      assert.deepStrictEqual(pack.cover, { emoji: '🍥', tone: 'violet' });

      const list = await player('GET', '/api/packs');
      assert.strictEqual(list.status, 200);
      const text = await list.text();
      for (const secret of SECRETS) assert.ok(!text.includes(secret), secret);
      const [item] = JSON.parse(text);
      assert.deepStrictEqual(
        { ...item, updatedAt: undefined },
        { id: pack.id, name: 'Soirée animés', description: '', cover: { emoji: '🍥', tone: 'violet' }, count: 3, categories: ['anime', 'films', 'musique'], updatedAt: undefined }
      );

      assert.strictEqual((await player('GET', `/api/packs/${pack.id}`)).status, 401);
      const detail = await (await editor('GET', `/api/packs/${pack.id}`)).json();
      assert.deepStrictEqual(detail.questions.map(q => q.id), ['q1', 'q2', 'q4']);
      assert.strictEqual(detail.questions[0].answer, 'Naruto');
      assert.deepStrictEqual(detail.missing, ['absent']);
    });
  });

  test('modification : 409 si la version a changé, 404 si absent ; suppression sans perte d’extrait', async () => {
    await withApps(async ({ editor }) => {
      const pack = await (await editor('POST', '/api/packs', { name: 'A', questionIds: ['q1'] })).json();
      const ok = await editor('PUT', `/api/packs/${pack.id}`, { ...pack, name: 'B', questionIds: ['q1', 'q3'] });
      assert.strictEqual(ok.status, 200);
      const updated = await ok.json();
      assert.strictEqual(updated.name, 'B');
      assert.notStrictEqual(updated.updatedAt, pack.updatedAt);

      const stale = await editor('PUT', `/api/packs/${pack.id}`, { ...pack, name: 'C' });
      assert.strictEqual(stale.status, 409);
      const conflict = await stale.json();
      assert.strictEqual(conflict.error, 'Ce pack a été modifié ailleurs entre-temps.');
      assert.strictEqual(conflict.current.name, 'B');

      assert.strictEqual((await editor('PUT', '/api/packs/inconnu', { ...pack })).status, 404);

      const bankBefore = await fs.readFile(process.env.QUESTIONS_FILE, 'utf-8');
      assert.strictEqual((await editor('DELETE', `/api/packs/${pack.id}`)).status, 204);
      assert.strictEqual(await fs.readFile(process.env.QUESTIONS_FILE, 'utf-8'), bankBefore);
      const gone = await editor('GET', `/api/packs/${pack.id}`);
      assert.strictEqual(gone.status, 404);
      assert.deepStrictEqual(await gone.json(), { error: 'Pack introuvable.' });
      assert.strictEqual((await editor('DELETE', `/api/packs/${pack.id}`)).status, 404);
    });
  });
});

describe('Contrôle des liens (REST et tâche)', () => {
  beforeEach(resetFiles);

  test('les extraits morts sortent du résumé public et du compte des packs ; les signalés restent', async () => {
    await writeJson(process.env.LINK_CHECKS_FILE, {
      q1: { status: 'dead', checkedAt: '2026-12-01T00:00:00.000Z' },
      q3: { status: 'reported', checkedAt: '2026-12-01T00:00:00.000Z', reports: 2 },
      disparue: { status: 'dead', checkedAt: '2026-12-01T00:00:00.000Z' }
    });
    await withApps(async ({ editor, player }) => {
      const summary = await (await player('GET', '/api/bank/summary')).json();
      assert.strictEqual(summary.total, 4);
      assert.strictEqual(summary.categories.anime, 1);

      await editor('POST', '/api/packs', { name: 'P', questionIds: ['q1', 'q3'] });
      const [pack] = await (await player('GET', '/api/packs')).json();
      assert.strictEqual(pack.count, 1);

      assert.strictEqual((await player('GET', '/api/links')).status, 401);
      const links = await (await editor('GET', '/api/links')).json();
      assert.deepStrictEqual(links.map(l => [l.key, l.status, l.reports]).sort(), [['q1', 'dead', 0], ['q3', 'reported', 2]]);
      assert.deepStrictEqual(links.find(l => l.key === 'q1').question, { id: 'q1', answer: 'Naruto', mediaUrl: Q1.mediaUrl, category: ['anime'] });

      assert.strictEqual((await editor('DELETE', '/api/links/q1')).status, 204);
      assert.strictEqual((await editor('DELETE', '/api/links/q1')).status, 404);
      assert.strictEqual((await player('GET', '/api/bank/summary').then(r => r.json())).total, 5);
    });
  });

  test('POST /api/links/check : une requête par vidéo, morts enregistrés, inconnus ignorés', async () => {
    const calls = [];
    const linkFetch = async url => {
      calls.push(String(url));
      if (url.includes('aaaaaaaaaaa')) return { status: 404 };
      if (url.includes('ccccccccccc')) return { status: 503 };
      return { status: 200 };
    };
    await withApps(async ({ editor, player }) => {
      assert.strictEqual((await player('POST', '/api/links/check')).status, 401);
      const response = await editor('POST', '/api/links/check');
      assert.strictEqual(response.status, 200);
      assert.deepStrictEqual(await response.json(), { checked: 4, dead: 1 });
      // q4 et q5 : la même vidéo, une seule requête
      assert.strictEqual(calls.length, 4);
      const checks = await readJson(process.env.LINK_CHECKS_FILE);
      assert.strictEqual(checks.q1.status, 'dead');
      assert.strictEqual(checks.q4.status, 'ok');
      assert.strictEqual(checks.q5.status, 'ok');
      assert.strictEqual(checks.q3, undefined);
    }, { linkFetch });
  });

  test('une seule vérification à la fois (409)', async () => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const slowFetch = async () => { await gate; return { status: 200 }; };
    await withApps(async ({ editor }) => {
      const first = runLinkChecks({ fetchImpl: slowFetch, sleep: async () => {} });
      const second = await editor('POST', '/api/links/check');
      assert.strictEqual(second.status, 409);
      assert.deepStrictEqual(await second.json(), { error: 'Une vérification est déjà en cours.' });
      release();
      assert.deepStrictEqual(await first, { checked: 4, dead: 0 });
    });
  });

  test('tâche périodique : coupée en test et à 0, période par défaut 24 h', () => {
    assert.strictEqual(linkCheckIntervalHours({}), 24);
    assert.strictEqual(linkCheckIntervalHours({ LINK_CHECK_INTERVAL_HOURS: '0' }), 0);
    assert.strictEqual(linkCheckIntervalHours({ LINK_CHECK_INTERVAL_HOURS: '6' }), 6);
    let called = false;
    const fetchImpl = async () => { called = true; return { status: 200 }; };
    startLinkChecks({ env: { NODE_ENV: 'test' }, fetchImpl, firstRunMs: 0 })();
    startLinkChecks({ env: { LINK_CHECK_INTERVAL_HOURS: '0' }, fetchImpl, firstRunMs: 0 })();
    const stop = startLinkChecks({ env: {}, fetchImpl, firstRunMs: 60_000 });
    stop();
    assert.strictEqual(called, false);
  });
});

describe('Import en lot (POST /api/suggest/batch)', () => {
  beforeEach(resetFiles);

  test('mêmes réponses que /api/suggest, dans l’ordre ; un item invalide → []', async () => {
    const refFetch = async url => {
      if (String(url).startsWith('https://api.deezer.com')) {
        return { ok: true, status: 200, json: async () => ({ data: [{ title: 'Africa', artist: { name: 'Toto' } }] }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const suggestHandlers = createSuggestHandlers({
      env: {},
      fetchImpl: refFetch,
      loadCategoriesImpl: async () => [{ id: 'chansons', name: 'Chansons' }],
      loadQuestionsImpl: async () => ({})
    });
    await withApps(async ({ editor, player }) => {
      const single = await (await editor('POST', '/api/suggest', { title: 'Toto - Africa (Official Video)', categories: ['chansons'] })).json();
      const batch = await editor('POST', '/api/suggest/batch', {
        items: [
          { title: 'Toto - Africa (Official Video)', categories: ['chansons'] },
          { title: '', categories: ['chansons'] },
          { title: 'x', categories: 'pas une liste' }
        ]
      });
      assert.strictEqual(batch.status, 200);
      const { results } = await batch.json();
      assert.strictEqual(results.length, 3);
      assert.deepStrictEqual(results[0], single);
      assert.ok(results[0].suggestions.length > 0);
      assert.deepStrictEqual(results[1], { suggestions: [] });
      assert.deepStrictEqual(results[2], { suggestions: [] });

      assert.strictEqual((await editor('POST', '/api/suggest/batch', { items: [] })).status, 400);
      const tooMany = Array.from({ length: 51 }, () => ({ title: 'a', categories: [] }));
      assert.strictEqual((await editor('POST', '/api/suggest/batch', { items: tooMany })).status, 400);
      assert.strictEqual((await player('POST', '/api/suggest/batch', { items: [{ title: 'a', categories: [] }] })).status, 401);
    }, { suggestHandlers });
  });
});

describe('Parties tirées d’un pack (socket)', () => {
  const ROOM = 'PACK01';

  function createMockSocket(id) {
    const events = {};
    const emitted = [];
    return {
      id,
      on(event, handler) { events[event] = handler; },
      emit(event, data) { emitted.push({ event, data }); },
      join() {},
      leave() {},
      _trigger(event, data) { return events[event]?.(data); },
      _getEmitted() { return emitted; }
    };
  }

  function createMockIO() {
    const events = [];
    return {
      to: () => ({ emit: (event, data) => events.push({ event, data }) }),
      sockets: { sockets: new Map() },
      events
    };
  }

  let packA;
  let packB;

  beforeEach(async () => {
    await resetFiles();
    await writeJson(process.env.PACKS_FILE, [
      { id: 'pa', name: 'Pack A', description: '', cover: { emoji: '', tone: 'rose' }, questionIds: ['q1', 'q3'], createdAt: 't', updatedAt: 't' },
      { id: 'pb', name: 'Pack B', description: '', cover: { emoji: '', tone: 'cyan' }, questionIds: ['q4', 'q5'], createdAt: 't', updatedAt: 't' }
    ]);
    packA = 'pa';
    packB = 'pb';
    roomRepository.rooms.clear();
    const room = createRoom(ROOM, 'host-id', 'socket-host', 'Hôte', ['anime'], 20);
    addPlayer(room, 'p1-id', 'socket-p1', 'Inès');
    roomRepository.rooms.set(ROOM, room);
  });

  test('game:start avec packIds : union des packs, sans filtre de thème ; les deux plages sortent', async () => {
    const io = createMockIO();
    const host = createMockSocket('socket-host');
    setupGameHandlers(host, io);

    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'], packIds: [packA, packB, 'inconnu'], questionCount: 10 });

    const room = roomRepository.get(ROOM);
    assert.strictEqual(room.gameState, 'playing');
    assert.deepStrictEqual(room.questions.map(q => q.id).sort(), ['q1', 'q3', 'q4', 'q5']);
    assert.deepStrictEqual(room.packIds, ['pa', 'pb']);
    assert.deepStrictEqual(room.packs, [{ id: 'pa', name: 'Pack A' }, { id: 'pb', name: 'Pack B' }]);
    const start = io.events.find(e => e.event === 'game:start');
    for (const secret of ['Naruto', 'Africa', 'Matrix']) assert.ok(!JSON.stringify(start.data).includes(secret), secret);

    // « Rejouer » garde le pool des packs
    await host._trigger('game:restart', { roomCode: ROOM });
    assert.ok(roomRepository.get(ROOM).questions.every(q => ['q1', 'q3', 'q4', 'q5'].includes(q.id)));
    assert.deepStrictEqual(roomRepository.get(ROOM).packIds, ['pa', 'pb']);
  });

  test('les liens morts sont exclus du tirage (thèmes et packs) ; pool vide → NO_QUESTIONS', async () => {
    await writeJson(process.env.LINK_CHECKS_FILE, { q1: { status: 'dead' }, q3: { status: 'dead' }, q2: { status: 'reported' } });
    const host = createMockSocket('socket-host');
    setupGameHandlers(host, createMockIO());

    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'] });
    assert.deepStrictEqual(roomRepository.get(ROOM).questions.map(q => q.id), ['q2']);

    roomRepository.get(ROOM).gameState = 'waiting';
    await host._trigger('game:start', { roomCode: ROOM, packIds: [packA] });
    assert.ok(host._getEmitted().some(e => e.event === 'error' && e.data.code === 'NO_QUESTIONS'));
  });

  test('packIds invalides → INVALID_PAYLOAD', async () => {
    const host = createMockSocket('socket-host');
    setupGameHandlers(host, createMockIO());
    await host._trigger('game:start', { roomCode: ROOM, packIds: [''] });
    await host._trigger('game:restart-with-categories', { roomCode: ROOM, packIds: 'pa' });
    await host._trigger('game:start', { roomCode: ROOM, packIds: Array.from({ length: 21 }, (_, i) => `p${i}`) });
    assert.strictEqual(host._getEmitted().filter(e => e.event === 'error' && e.data.code === 'INVALID_PAYLOAD').length, 3);
    assert.strictEqual(roomRepository.get(ROOM).gameState, 'waiting');
  });

  test('room:settings packIds : noms dans room:state et l’aperçu, game:start les reprend, [] revient aux thèmes', async () => {
    const io = createMockIO();
    const host = createMockSocket('socket-host');
    setupRoomHandlers(host, io);
    setupGameHandlers(host, io);

    await host._trigger('room:settings', { roomCode: ROOM, packIds: [packB, 'inconnu'] });
    const room = roomRepository.get(ROOM);
    const state = io.events.filter(e => e.event === 'room:state').at(-1).data;
    assert.deepStrictEqual(state.settings.packs, [{ id: 'pb', name: 'Pack B' }]);
    assert.deepStrictEqual(getRoomPreview(room).settings.packs, [{ id: 'pb', name: 'Pack B' }]);

    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'] });
    assert.deepStrictEqual(room.questions.map(q => q.id).sort(), ['q4', 'q5']);

    room.gameState = 'waiting';
    await host._trigger('room:settings', { roomCode: ROOM, packIds: [] });
    assert.deepStrictEqual(room.packs, []);
    assert.deepStrictEqual(io.events.filter(e => e.event === 'room:state').at(-1).data.settings.packs, []);
    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'] });
    assert.deepStrictEqual(room.questions.map(q => q.id).sort(), ['q1', 'q2']);

    // Un invité ne règle pas les packs
    const guest = createMockSocket('socket-p1');
    setupRoomHandlers(guest, io);
    room.gameState = 'waiting';
    await guest._trigger('room:settings', { roomCode: ROOM, packIds: [packA] });
    assert.deepStrictEqual(room.packs, []);
    assert.ok(guest._getEmitted().some(e => e.event === 'error' && e.data.code === 'UNAUTHORIZED'));
  });

  test('game:media-error : signalé une fois par joueur, jamais au-dessus d’un mort, ignoré sinon', async () => {
    const io = createMockIO();
    const host = createMockSocket('socket-host');
    const guest = createMockSocket('socket-p1');
    setupGameHandlers(host, io);
    setupGameHandlers(guest, io);
    await host._trigger('game:start', { roomCode: ROOM, packIds: [packB] });
    const room = roomRepository.get(ROOM);
    const first = room.questions[0].id;
    const second = room.questions[1].id;

    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 0 });
    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 0 });
    await host._trigger('game:media-error', { roomCode: ROOM, questionIndex: 0 });
    let checks = await readJson(process.env.LINK_CHECKS_FILE);
    assert.strictEqual(checks[first].status, 'reported');
    assert.strictEqual(checks[first].reports, 2);

    await writeJson(process.env.LINK_CHECKS_FILE, { ...checks, [second]: { status: 'dead', checkedAt: 'x' } });
    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 1 });
    checks = await readJson(process.env.LINK_CHECKS_FILE);
    assert.strictEqual(checks[second].status, 'dead');

    const before = await fs.readFile(process.env.LINK_CHECKS_FILE, 'utf-8');
    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 99 });
    await guest._trigger('game:media-error', { roomCode: 'NOPE99', questionIndex: 0 });
    assert.strictEqual(await fs.readFile(process.env.LINK_CHECKS_FILE, 'utf-8'), before);
    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: -1 });
    assert.ok(guest._getEmitted().some(e => e.event === 'error' && e.data.code === 'INVALID_PAYLOAD'));
  });
});
