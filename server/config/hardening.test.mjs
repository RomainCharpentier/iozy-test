/** Freins, en-têtes et plafonds qui protègent un serveur ouvert à tous (petite instance, trafic compté) */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { io as connectClient } from 'socket.io-client';
import { clientIp, createCounter } from './rateLimit.js';
import { createExpressApp } from './server.js';
import { createSocketServer } from './socket.js';
import { setupRoomHandlers } from '../handlers/roomHandlers.js';
import { setupGameHandlers } from '../handlers/gameHandlers.js';
import { roomRepository } from '../infrastructure/roomRepository.js';
import { ROOM_PLAYERS_MAX, addPlayer, createRoom, isRoomFull } from '../domain/room.js';
import { PseudoTakenError, createAccount, createSession, deleteSession, getAccountsFile, listAccounts, updateAccount } from '../infrastructure/accountRepository.js';
import { loadQuestions } from '../infrastructure/questionRepository.js';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

test('compteur : fenêtre fixe, essai oublié, clés périmées retirées', () => {
  let at = 0;
  const counter = createCounter({ windowMs: 100, now: () => at });
  assert.strictEqual(counter.hit('a'), 1);
  assert.strictEqual(counter.hit('a'), 2);
  counter.undo('a');
  assert.strictEqual(counter.hit('a'), 2);
  assert.strictEqual(counter.hit('b'), 1);
  at = 100;
  assert.strictEqual(counter.hit('c'), 1);
  assert.strictEqual(counter.size(), 1);
  assert.strictEqual(counter.hit('a'), 1);
});

test('adresse du joueur : jamais celle qu’il invente', () => {
  const headers = { 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 2.2.2.2, 10.0.0.4' };
  assert.strictEqual(clientIp(headers, '10.0.0.5', { RENDER: 'true' }), '1.1.1.1');
  assert.strictEqual(clientIp(headers, '10.0.0.5', {}), '2.2.2.2');
  assert.strictEqual(clientIp(headers, '3.3.3.3', {}), '3.3.3.3');
  // Réseau local derrière un proxy : chacun la sienne
  assert.strictEqual(clientIp({ 'x-forwarded-for': '192.168.1.20' }, '::ffff:172.18.0.2', {}), '192.168.1.20');
  assert.strictEqual(clientIp({}, undefined, {}), 'inconnue');
});

test('salon « sans limite » : plein à 50', () => {
  const room = createRoom('FULL22', 'p0', 's0', 'Hôte', []);
  for (let i = 1; i < ROOM_PLAYERS_MAX; i++) {
    assert.strictEqual(isRoomFull(room), false);
    addPlayer(room, `p${i}`, `s${i}`, `J${i}`);
  }
  assert.strictEqual(isRoomFull(room), true);
});

test('sessions : 20 par compte, un faux jeton n’écrit rien', async () => {
  const account = await createAccount({ pseudo: 'Sessions', passwordHash: 'x', avatar: '🎮' });
  const other = await createAccount({ pseudo: 'Autre', passwordHash: 'x', avatar: '🎮' });
  await createSession(other.id);
  for (let i = 0; i < 23; i++) await createSession(account.id);
  const count = Object.fromEntries((await listAccounts()).map(e => [e.account.pseudo, e.sessions]));
  assert.strictEqual(count.Sessions, 20);
  assert.strictEqual(count.Autre, 1);
  const { mtimeMs } = await fs.stat(getAccountsFile());
  await deleteSession('z'.repeat(43));
  assert.strictEqual((await fs.stat(getAccountsFile())).mtimeMs, mtimeMs);
});

test('pseudo d’admin d’office : libéré par un changement de nom, personne ne le reprend', async t => {
  const previous = process.env.IOZYTEST_ADMINS;
  process.env.IOZYTEST_ADMINS = 'Chef';
  t.after(() => {
    if (previous === undefined) delete process.env.IOZYTEST_ADMINS;
    else process.env.IOZYTEST_ADMINS = previous;
  });
  const chef = await createAccount({ pseudo: 'Chef', passwordHash: 'x', avatar: '🎮' });
  await updateAccount(chef.id, { pseudo: 'CHEF' });
  await updateAccount(chef.id, { pseudo: 'Romane', role: 'admin' });
  await assert.rejects(createAccount({ pseudo: 'chef', passwordHash: 'x', avatar: '🎮' }), PseudoTakenError);
  const intruder = await createAccount({ pseudo: 'Intrus', passwordHash: 'x', avatar: '🎮' });
  await assert.rejects(updateAccount(intruder.id, { pseudo: 'Chéf' }), PseudoTakenError);
  assert.strictEqual((await updateAccount(chef.id, { pseudo: 'Chef' })).pseudo, 'Chef');
});

test('banque lue pour jouer : analysée une fois par version, relue dès qu’elle change', async t => {
  const file = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'banque-')), 'questions.json');
  const previous = process.env.QUESTIONS_FILE;
  process.env.QUESTIONS_FILE = file;
  t.after(async () => {
    if (previous === undefined) delete process.env.QUESTIONS_FILE;
    else process.env.QUESTIONS_FILE = previous;
    await fs.rm(path.dirname(file), { recursive: true });
  });
  await fs.writeFile(file, '{"pop":[{"id":"1","answer":"A"}]}');
  const first = await loadQuestions({ recent: true });
  assert.strictEqual(await loadQuestions({ recent: true }), first);
  await fs.writeFile(file, '{"pop":[{"id":"1","answer":"B"}]}');
  assert.strictEqual((await loadQuestions({ recent: true })).pop[0].answer, 'B');
  await fs.writeFile(file, '');
  await assert.rejects(loadQuestions({ recent: true }));
});

describe('le vrai serveur', () => {
  let httpServer, io, url;
  const clients = [];
  const connect = async () => {
    const socket = connectClient(url, { transports: ['websocket'], reconnection: false, forceNew: true });
    clients.push(socket);
    await new Promise((resolve, reject) => socket.once('connect', resolve).once('connect_error', reject));
    return socket;
  };
  const next = (socket, event) => new Promise(resolve => socket.once(event, resolve));
  const post = (route, body) => fetch(`${url}/api${route}`, { method: 'POST', headers: JSON_HEADERS, body });

  before(async () => {
    httpServer = createServer(createExpressApp());
    io = createSocketServer(httpServer);
    io.on('connection', socket => {
      setupRoomHandlers(socket, io);
      setupGameHandlers(socket, io);
    });
    await new Promise(resolve => httpServer.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${httpServer.address().port}`;
  });
  after(async () => {
    clients.forEach(socket => socket.disconnect());
    for (const room of roomRepository.getAll()) roomRepository.delete(room.code);
    await io.close();
  });

  test('en-têtes de sécurité, erreurs en JSON', async () => {
    const health = await fetch(`${url}/api/health`);
    assert.strictEqual(health.headers.get('x-powered-by'), null);
    assert.strictEqual(health.headers.get('x-content-type-options'), 'nosniff');
    assert.match(health.headers.get('strict-transport-security'), /max-age=31536000/);
    assert.match(health.headers.get('content-security-policy'), /frame-ancestors 'self'/);
    for (const res of [await post('/account/login', '{'), await fetch(`${url}/api/rooms/%E0%A4%A`)]) {
      assert.strictEqual(res.status, 400);
      assert.deepStrictEqual(await res.json(), { error: 'Requête invalide.' });
    }
  });

  test('cent mots de passe essayés ensemble : dix passent, pas plus', async () => {
    const body = JSON.stringify({ pseudo: 'Personne', password: 'mauvais-mot' });
    const statuses = await Promise.all(Array.from({ length: 100 }, () => post('/account/login', body).then(r => r.status)));
    assert.strictEqual(statuses.filter(s => s === 401).length, 10);
    assert.strictEqual(statuses.filter(s => s === 429).length, 90);
  });

  test('en ligne, les extraits envoyés par l’hôte sont ignorés', async t => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    t.after(() => {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    });
    const host = await connect();
    host.emit('room:create', { playerId: 'h1', playerName: 'Hôte' });
    const { roomCode } = await next(host, 'room:created');
    host.emit('game:start', { roomCode, questions: [{ id: 'x', category: 'pop', mediaUrl: 'https://ailleurs.test/x.png', answer: 'X' }] });
    assert.strictEqual((await next(host, 'error')).code, 'NO_QUESTIONS');
  });

  test('l’état diffusé ne répète pas les extraits, celui du joueur les garde', async () => {
    const host = await connect();
    host.emit('room:create', { playerId: 'h2', playerName: 'Hôte' });
    const { roomCode } = await next(host, 'room:created');
    const broadcast = new Promise(resolve => host.on('room:state', state => state.phase === 'playing' && resolve(state)));
    host.emit('game:start', { roomCode, questions: [{ id: 'x', category: 'pop', mediaUrl: 'https://youtu.be/aaaaaaaaaaa', answer: 'X' }] });
    assert.strictEqual('questions' in (await broadcast), false);
    host.removeAllListeners('room:state');
    host.emit('game:get-state', { roomCode });
    assert.strictEqual((await next(host, 'room:state')).questions.length, 1);
  });

  test('une connexion qui inonde est ignorée, puis coupée', async () => {
    const socket = await connect();
    let answered = 0;
    socket.on('error', () => (answered += 1));
    const cut = next(socket, 'disconnect');
    for (let i = 0; i < 1100; i++) socket.emit('room:leave', {});
    await cut;
    assert.ok(answered <= 200, `${answered} réponses`);
  });

  test('soixante salons ouverts d’une adresse, pas un de plus', async () => {
    const socket = await connect();
    let created = 0;
    socket.on('room:created', () => (created += 1));
    const refused = next(socket, 'error');
    for (let i = 0; i < 61; i++) socket.emit('room:create', { playerId: `r${i}`, playerName: 'Hôte' });
    assert.strictEqual((await refused).code, 'TOO_MANY_ROOMS');
    assert.ok(created <= 60);
  });
});
