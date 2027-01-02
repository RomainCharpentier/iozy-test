/**
 * Phase 5 « La base » : corbeille, contrôle des liens, import en lot, signalements en
 * partie. Fichiers temporaires : jamais le vrai data/, jamais YouTube.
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

const ENV_KEYS = ['QUESTIONS_FILE', 'TRASH_FILE', 'LINK_CHECKS_FILE', 'ACCOUNTS_FILE'];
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
  for (const key of ['TRASH_FILE', 'LINK_CHECKS_FILE']) await fs.rm(process.env[key], { force: true });
}

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'iozytest-phase5-'));
  process.env.QUESTIONS_FILE = path.join(dir, 'questions.json');
  process.env.TRASH_FILE = path.join(dir, 'trash.json');
  process.env.LINK_CHECKS_FILE = path.join(dir, 'link-checks.json');
  process.env.ACCOUNTS_FILE = path.join(dir, 'accounts.json');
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

describe('Contrôle des liens (REST et tâche)', () => {
  beforeEach(resetFiles);

  test('les extraits morts sortent du résumé public ; les signalés restent', async () => {
    await writeJson(process.env.LINK_CHECKS_FILE, {
      q1: { status: 'dead', checkedAt: '2026-12-01T00:00:00.000Z' },
      q3: { status: 'reported', checkedAt: '2026-12-01T00:00:00.000Z', reports: 2 },
      disparue: { status: 'dead', checkedAt: '2026-12-01T00:00:00.000Z' }
    });
    await withApps(async ({ editor, player }) => {
      const summary = await (await player('GET', '/api/bank/summary')).json();
      assert.strictEqual(summary.total, 4);
      assert.strictEqual(summary.categories.anime, 1);

      assert.strictEqual((await player('GET', '/api/links')).status, 401);
      const links = await (await editor('GET', '/api/links')).json();
      assert.deepStrictEqual(links.map(l => [l.key, l.status, l.reports]).sort(), [['q1', 'dead', 0], ['q3', 'reported', 2]]);
      assert.deepStrictEqual(links.find(l => l.key === 'q1').question, { id: 'q1', answer: 'Naruto', mediaUrl: Q1.mediaUrl, category: ['anime'] });

      assert.strictEqual((await editor('DELETE', '/api/links/q1')).status, 204);
      assert.strictEqual((await editor('DELETE', '/api/links/q1')).status, 404);
      assert.strictEqual((await player('GET', '/api/bank/summary').then(r => r.json())).total, 5);
    });
  });

  test('changer la vidéo d’un extrait mort le remet dans le tirage', async () => {
    const dead = { q1: { status: 'dead', checkedAt: '2026-12-01T00:00:00.000Z' } };
    await writeJson(process.env.LINK_CHECKS_FILE, dead);
    await withApps(async ({ editor }) => {
      const put = body => editor('PUT', '/api/questions/q1', { ...Q1, ...body });
      const kept = await (await put({ hint: 'Autre indice' })).json();
      assert.deepStrictEqual(await readJson(process.env.LINK_CHECKS_FILE), dead);
      const mediaUrl = 'https://www.youtube.com/watch?v=zzzzzzzzzzz';
      const response = await put({ mediaUrl, updatedAt: kept.updatedAt });
      assert.strictEqual(response.status, 200);
      assert.strictEqual((await response.json()).mediaUrl, mediaUrl);
      assert.deepStrictEqual(await readJson(process.env.LINK_CHECKS_FILE), {});
    });
  });

  test('POST /api/links/check : une requête par vidéo, morts enregistrés, illisibles signalés, inconnus ignorés', async () => {
    const calls = [];
    const linkFetch = async url => {
      calls.push(String(url));
      if (url.includes('aaaaaaaaaaa')) return { status: 404 };
      if (url.includes('ccccccccccc')) return { status: 503 };
      if (url.startsWith('https://www.youtube.com/watch?v=bbbbbbbbbbb')) {
        return { status: 200, text: async () => '{"playabilityStatus":{"status":"UNPLAYABLE","reason":"Vidéo non disponible"}}' };
      }
      return { status: 200, text: async () => '{"playabilityStatus":{"status":"OK"}}' };
    };
    await withApps(async ({ editor, player }) => {
      assert.strictEqual((await player('POST', '/api/links/check')).status, 401);
      const response = await editor('POST', '/api/links/check');
      assert.strictEqual(response.status, 200);
      assert.deepStrictEqual(await response.json(), { checked: 4, dead: 1, unplayable: 1 });
      // q4 et q5 : la même vidéo, une seule requête oEmbed ; la page n'est lue qu'après un 200
      assert.strictEqual(calls.filter(u => u.includes('oembed')).length, 4);
      assert.strictEqual(calls.filter(u => u.startsWith('https://www.youtube.com/watch')).length, 2);
      const checks = await readJson(process.env.LINK_CHECKS_FILE);
      assert.strictEqual(checks.q1.status, 'dead');
      assert.strictEqual(checks.q2.status, 'reported');
      assert.strictEqual(checks.q4.status, 'ok');
      assert.strictEqual(checks.q5.status, 'ok');
      assert.strictEqual(checks.q3, undefined);
    }, { linkFetch });
  });

  test('vidéo remplacée pendant la vérification : l’ancien résultat ne marque pas la nouvelle', async () => {
    const linkFetch = async url => {
      if (!url.includes('aaaaaaaaaaa')) return { status: 200, text: async () => '{"playabilityStatus":{"status":"OK"}}' };
      await writeJson(process.env.QUESTIONS_FILE, { ...BANK, anime: [{ ...Q1, mediaUrl: yt('eeeeeeeeeee') }, Q2] });
      return { status: 404 };
    };
    await runLinkChecks({ fetchImpl: linkFetch, sleep: async () => {} });
    const checks = await readJson(process.env.LINK_CHECKS_FILE);
    assert.strictEqual(checks.q1, undefined);
    assert.strictEqual(checks.q2.status, 'ok');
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
      assert.deepStrictEqual(await first, { checked: 4, dead: 0, unplayable: 0 });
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

describe('Tirage et signalements en partie (socket)', () => {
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

  beforeEach(async () => {
    await resetFiles();
    roomRepository.rooms.clear();
    const room = createRoom(ROOM, 'host-id', 'socket-host', 'Hôte', ['anime'], 20);
    addPlayer(room, 'p1-id', 'socket-p1', 'Inès');
    roomRepository.rooms.set(ROOM, room);
  });

  test('les liens morts sont exclus du tirage ; pool vide → NO_QUESTIONS', async () => {
    await writeJson(process.env.LINK_CHECKS_FILE, { q1: { status: 'dead' }, q3: { status: 'dead' }, q2: { status: 'reported' } });
    const host = createMockSocket('socket-host');
    setupGameHandlers(host, createMockIO());

    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'] });
    assert.deepStrictEqual(roomRepository.get(ROOM).questions.map(q => q.id), ['q2']);

    roomRepository.get(ROOM).gameState = 'waiting';
    await writeJson(process.env.LINK_CHECKS_FILE, { q1: { status: 'dead' }, q2: { status: 'dead' }, q3: { status: 'dead' } });
    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'] });
    assert.ok(host._getEmitted().some(e => e.event === 'error' && e.data.code === 'NO_QUESTIONS'));
  });

  test('game:media-error : signalé une fois par joueur, jamais au-dessus d’un mort, ignoré sinon', async () => {
    const io = createMockIO();
    const host = createMockSocket('socket-host');
    const guest = createMockSocket('socket-p1');
    setupGameHandlers(host, io);
    setupGameHandlers(guest, io);
    await host._trigger('game:start', { roomCode: ROOM, categories: ['anime'] });
    const room = roomRepository.get(ROOM);
    const first = room.questions[0].id;
    const second = room.questions[1].id;

    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 0 });
    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 0 });
    await host._trigger('game:media-error', { roomCode: ROOM, questionIndex: 0 });
    let checks = await readJson(process.env.LINK_CHECKS_FILE);
    assert.strictEqual(checks[first].status, 'reported');
    assert.strictEqual(checks[first].reports, 2);

    // Un extrait à venir ne se signale pas : personne ne l'a encore entendu
    await guest._trigger('game:media-error', { roomCode: ROOM, questionIndex: 1 });
    assert.strictEqual((await readJson(process.env.LINK_CHECKS_FILE))[second], undefined);

    room.currentQuestionIndex = 1;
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

  test('game:flag-extract : éditeurs et admins seulement, une fois chacun, sur un extrait révélé ; corriger ou valider l’efface', async () => {
    const io = createMockIO();
    const host = createMockSocket('socket-host');
    const guest = createMockSocket('socket-p1');
    const stranger = createMockSocket('socket-inconnu');
    for (const socket of [host, guest, stranger]) setupGameHandlers(socket, io);
    await writeJson(process.env.ACCOUNTS_FILE, {
      accounts: [{ id: 'a1', pseudo: 'Ed', role: 'editeur' }, { id: 'a2', pseudo: 'Chef', role: 'admin' }, { id: 'a3', pseudo: 'Joueur' }],
      sessions: []
    });
    const flag = (socket, questionIndex, more) => socket._trigger('game:flag-extract', { roomCode: ROOM, questionIndex, ...more });
    const checks = () => readJson(process.env.LINK_CHECKS_FILE);

    const room = roomRepository.get(ROOM);
    const playerOf = socket => room.players.find(p => p.socketId === socket.id);
    room.questions = [{ ...Q1, fields: { artist: 'KANA-BOON' } }, Q3, Q2];
    playerOf(guest).accountId = 'a1';
    playerOf(host).accountId = 'a2';
    // Avant la révélation, rien ne se signale
    await flag(guest, 0);
    room.roundHistory = [{ questionIndex: 0 }, { questionIndex: 1 }];
    await writeJson(process.env.LINK_CHECKS_FILE, { q3: { status: 'dead', checkedAt: 'x' } });
    await flag(stranger, 0);
    await flag(guest, 2);
    await flag(guest, 5);
    // Sans compte, ou un compte joueur : refusé
    for (const accountId of [undefined, 'a3', 'inconnu']) {
      playerOf(guest).accountId = accountId;
      await flag(guest, 0);
    }
    playerOf(guest).accountId = 'a1';
    assert.deepStrictEqual(await checks(), { q3: { status: 'dead', checkedAt: 'x' } });
    await flag(guest, -1);
    assert.ok(guest._getEmitted().some(e => e.event === 'error' && e.data.code === 'INVALID_PAYLOAD'));

    await flag(guest, 0);
    await flag(guest, 0);
    await flag(host, 0);
    await flag(host, 1);
    assert.deepStrictEqual(await checks(), { q1: { status: 'ok', flags: 2 }, q3: { status: 'dead', checkedAt: 'x', flags: 1 } });

    // Ce qui est faux, puis sa correction : le même drapeau
    await flag(guest, 0, { fault: 'artist' });
    await flag(guest, 0, { fault: 'artist', value: ' FLOW\n' });
    await flag(host, 0, { fault: 'artist' });
    await flag(host, 0, { fault: 'sound' });
    assert.deepStrictEqual((await checks()).q1, { status: 'ok', flags: 2, faults: { artist: 'FLOW', sound: '' } });
    // Un champ que l'extrait n'a pas, ou une valeur qui n'est pas un texte
    for (const more of [{ fault: 'year' }, { fault: '__proto__' }, { fault: 'artist', value: 3 }]) {
      const errors = () => host._getEmitted().filter(e => e.event === 'error').length;
      const before = errors();
      await flag(host, 0, more);
      assert.strictEqual(errors(), before + 1);
    }

    // Le contrôle de la nuit ne les efface pas
    await runLinkChecks({ fetchImpl: async () => ({ status: 200, text: async () => '' }), sleep: async () => {} });
    assert.strictEqual((await checks()).q1.flags, 2);

    await withApps(async ({ editor }) => {
      const links = await (await editor('GET', '/api/links')).json();
      assert.deepStrictEqual(links.map(l => [l.key, l.status, l.flags]).sort(), [['q1', 'ok', 2], ['q3', 'ok', 1]]);
      assert.deepStrictEqual(links.find(l => l.key === 'q1').faults, { artist: 'FLOW', sound: '' });
      // Toujours jouable
      assert.strictEqual((await (await editor('GET', '/api/bank/summary')).json()).total, 5);
      assert.strictEqual((await editor('PUT', '/api/questions/q1', { ...Q1, hint: 'Ninja' })).status, 200);
      assert.strictEqual((await editor('DELETE', '/api/links/q3')).status, 204);
      assert.deepStrictEqual(await (await editor('GET', '/api/links')).json(), []);
    });
  });
});
