/** tools/backup.mjs lancé pour de vrai, dans un faux dossier personnel et contre un faux Upstash en HTTP. */
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../tools/backup.mjs', import.meta.url));
const TOKEN = 'jeton-tres-secret';
const db = new Map();
let failOn = null;
let writes = 0;

const upstash = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const [cmd, ...args] = JSON.parse(body);
  const reply = (status, payload) => {
    res.statusCode = status;
    res.end(JSON.stringify(payload));
  };
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return reply(401, { error: 'WRONGPASS' });
  if (cmd === failOn) return reply(500, { error: 'ERR panne simulée' });
  if (cmd === 'GET') return reply(200, { result: db.get(args[0]) ?? null });
  if (cmd === 'SCAN') {
    // Deux pages, avec une clé rendue deux fois : Redis en a le droit
    const found = [...db.keys()].filter(key => key.startsWith(args[2].slice(0, -1)));
    const half = Math.ceil(found.length / 2);
    return reply(200, { result: args[0] === '0' ? ['7', found.slice(0, half)] : ['0', found.slice(Math.max(0, half - 1))] });
  }
  writes += 1;
  if (cmd === 'SET') db.set(args[0], args[1]);
  else if (cmd === 'DEL') args.forEach(key => db.delete(key));
  else return reply(400, { error: `ERR commande inconnue ${cmd}` });
  return reply(200, { result: 'OK' });
});
await new Promise(resolve => upstash.listen(0, '127.0.0.1', resolve));

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'iozytest-backup-'));
const dir = path.join(home, 'IozyTest-sauvegardes');
const url = `http://127.0.0.1:${upstash.address().port}`;

/** Lance le script ; `input` est ce qui est tapé au clavier, `beforeAnswer` se passe pendant l'attente */
async function run(args = [], input = '', beforeAnswer = () => {}) {
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.UPSTASH_REDIS_REST_URL;
  delete env.UPSTASH_REDIS_REST_TOKEN;
  const child = spawn(process.execPath, [SCRIPT, ...args], { env });
  let output = '';
  child.stdout.on('data', chunk => {
    output += chunk;
    if (!output.includes('Tape RESTAURER') || child.stdin.writableEnded) return;
    beforeAnswer();
    child.stdin.end(input);
  });
  child.stderr.on('data', chunk => (output += chunk));
  const code = await new Promise(resolve => child.on('close', resolve));
  assert.ok(!output.includes(TOKEN) && !output.includes(url), 'ni le jeton ni l’adresse affichés');
  return { code, output };
}
const backups = () => fs.readdirSync(dir).filter(name => name.endsWith('.json')).sort();
const base64 = text => Buffer.from(text).toString('base64');

beforeEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'upstash.env'), `UPSTASH_REDIS_REST_URL="${url}"\nUPSTASH_REDIS_REST_TOKEN="${TOKEN}"\n`);
  failOn = null;
  writes = 0;
  db.clear();
  db.set('iozytest:accounts.json', base64('{"accounts":["Zoé"]}'));
  db.set('iozytest:evenings.json', base64('[]'));
  db.set('iozytest:skins/kazoo/pompier/r1/neutral.webp', Buffer.from([0x52, 0x49, 0, 255]).toString('base64'));
  db.set('autre:cle', 'à une autre app');
});

after(() => {
  upstash.close();
  fs.rmSync(home, { recursive: true, force: true });
});

test('sauvegarder puis restaurer redonne exactement les mêmes clés', async () => {
  const before = new Map(db);
  const saved = await run();
  assert.equal(saved.code, 0, saved.output);
  assert.equal(writes, 0, 'une sauvegarde n’écrit rien en ligne');
  const [file] = backups();
  assert.ok(!fs.readFileSync(path.join(dir, file), 'utf-8').includes('autre:cle'));

  db.set('iozytest:accounts.json', base64('{"accounts":[]}'));
  db.delete('iozytest:evenings.json');
  db.set('iozytest:trash.json', base64('{}'));
  const damaged = new Map(db);

  const restored = await run(['restore', path.join(dir, file)], 'RESTAURER\n');
  assert.equal(restored.code, 0, restored.output);
  assert.deepEqual(new Map([...db].sort()), new Map([...before].sort()));

  // L'état écrasé a sa propre sauvegarde : une restauration se défait
  assert.equal(backups().length, 2);
  await run(['restore', path.join(dir, backups()[1])], 'RESTAURER\n');
  assert.deepEqual(new Map([...db].sort()), new Map([...damaged].sort()));
});

test('restaurer dans une base vide', async () => {
  const before = new Map(db);
  await run();
  db.clear();
  db.set('autre:cle', 'à une autre app');
  const { code, output } = await run(['restore', path.join(dir, backups()[0])], 'RESTAURER\n');
  assert.equal(code, 0, output);
  assert.deepEqual(new Map([...db].sort()), new Map([...before].sort()));
});

test('ce que le jeu écrit pendant la confirmation est aussi remis en état', async () => {
  const before = new Map(db);
  await run();
  db.delete('iozytest:evenings.json');
  const { code, output } = await run(['restore', path.join(dir, backups()[0])], 'RESTAURER\n', () => {
    db.set('iozytest:accounts.json', base64('{"accounts":[]}'));
    db.set('iozytest:trash.json', base64('{}'));
  });
  assert.equal(code, 0, output);
  assert.deepEqual(new Map([...db].sort()), new Map([...before].sort()));
});

test('sans le mot exact, rien n’est écrit', async () => {
  await run();
  db.set('iozytest:accounts.json', base64('{}'));
  for (const answer of ['oui\n', '\n', '']) {
    const { code } = await run(['restore', path.join(dir, backups()[0])], answer);
    assert.notEqual(code, 0);
  }
  assert.equal(writes, 0);
});

test('un fichier qui n’est pas une sauvegarde est refusé', async () => {
  const file = path.join(home, 'autre.json');
  for (const content of ['{"iozytest:acc', '{}', '[]', 'null', '{"autre:cle":"x"}', '{"iozytest:a":1}', '{"iozytest:a":"pas du base64 !"}']) {
    fs.writeFileSync(file, content);
    const { code } = await run(['restore', file], 'RESTAURER\n');
    assert.notEqual(code, 0, content);
  }
  assert.notEqual((await run(['restore'])).code, 0);
  assert.notEqual((await run(['restor'])).code, 0);
  assert.equal(writes, 0);
});

test('une panne ou une base vide fait échouer la sauvegarde, sans fichier', async () => {
  failOn = 'GET';
  assert.notEqual((await run()).code, 0);
  failOn = null;
  db.clear();
  assert.notEqual((await run()).code, 0);
  fs.writeFileSync(path.join(dir, 'upstash.env'), '');
  assert.notEqual((await run()).code, 0);
  assert.deepEqual(backups(), []);
});
