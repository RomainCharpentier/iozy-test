/** La banque livrée et celle de Redis, avec le vrai dépôt de questions et un Upstash simulé en HTTP. */
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const db = new Map();
let failOn = null;
const upstash = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const [cmd, key, value] = JSON.parse(body);
  if (cmd === failOn) {
    res.statusCode = 500;
    return res.end('{"error":"ERR panne simulée"}');
  }
  if (cmd === 'SET') db.set(key, value);
  return res.end(JSON.stringify({ result: cmd === 'GET' ? db.get(key) ?? null : 'OK' }));
});
await new Promise(resolve => upstash.listen(0, '127.0.0.1', resolve));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-bank-'));
const file = path.join(dir, 'questions.json');
process.env.QUESTIONS_FILE = file;
process.env.UPSTASH_REDIS_REST_URL = `http://127.0.0.1:${upstash.address().port}`;
process.env.UPSTASH_REDIS_REST_TOKEN = 'jeton';
// storage.js refuse Redis sous node --test : levé le temps de le charger sur le faux Upstash
const context = process.env.NODE_TEST_CONTEXT;
delete process.env.NODE_TEST_CONTEXT;
const { addQuestion, deleteQuestion, loadQuestions, replaceQuestion, syncShippedQuestions } = await import('./questionRepository.js');
process.env.NODE_TEST_CONTEXT = context;

after(() => {
  upstash.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const q = n => ({ id: `id-${n}`, category: 'films', type: 'video', mediaUrl: `https://www.youtube.com/watch?v=${String(n).padStart(11, '0')}`, answer: `Film ${n}` });
/** Un déploiement : une nouvelle banque livrée, puis le démarrage du serveur */
const deploy = async (...numbers) => {
  fs.writeFileSync(file, JSON.stringify({ films: numbers.map(q) }));
  await syncShippedQuestions();
};
const online = async () => (await loadQuestions()).films.map(question => question.answer);

beforeEach(() => {
  db.clear();
  failOn = null;
});

test('sans modification en ligne, la banque livrée est servie et rien n’est écrit', async () => {
  await deploy(1, 2);
  assert.deepEqual(await online(), ['Film 1', 'Film 2']);
  assert.equal(db.size, 0);
});

test('après des modifications en ligne, les déploiements suivants ajoutent leurs extraits', async () => {
  await deploy(1, 2);
  await deleteQuestion('id-1');
  await replaceQuestion('id-2', { ...q(2), answer: 'Corrigé' });
  await addQuestion({ ...q(9), id: undefined });

  await deploy(1, 2, 3);
  assert.deepEqual(await online(), ['Corrigé', 'Film 9', 'Film 3']);

  await deleteQuestion('id-3');
  await deploy(1, 2, 3, 4);
  assert.deepEqual(await online(), ['Corrigé', 'Film 9', 'Film 4'], 'un extrait supprimé ne revient pas');
});

test('un redémarrage sans nouveauté n’écrit rien', async () => {
  await deploy(1);
  await addQuestion(q(9));
  await deploy(1, 2);
  failOn = 'SET';
  await syncShippedQuestions();
  assert.deepEqual(await online(), ['Film 1', 'Film 9', 'Film 2']);
});

test('une panne pendant la fusion ne perd rien : elle reprend au démarrage suivant', async () => {
  await deploy(1);
  await addQuestion(q(9));
  failOn = 'SET';
  await assert.rejects(deploy(1, 2), /panne simulée/);
  failOn = null;
  assert.deepEqual(await online(), ['Film 1', 'Film 9']);
  await syncShippedQuestions();
  assert.deepEqual(await online(), ['Film 1', 'Film 9', 'Film 2']);
});
